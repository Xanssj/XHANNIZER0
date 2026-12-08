'use strict';

const { runPowerShell, psData } = require('./powershell');

// Windows guarda si una app de inicio está activa en «StartupApproved», no en la lista Run:
// el Administrador de tareas y Configuración escriben ahí 12 bytes por entrada. Primer byte
// par = activa, impar = desactivada (los 8 bytes siguientes son la fecha). Sin valor = activa.
// XHANNIZER0 usa ese mismo mecanismo para que la app y Windows muestren siempre lo mismo.
const APPROVED = 'Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved';
const LEGACY_DISABLED = 'HKCU:\\Software\\XHANNIZER0\\DisabledStartup';

// Fuentes que se pueden cambiar sin permisos de administrador (todas del usuario).
const TOGGLE_SOURCES = {
  'hkcu-run': `HKCU:\\${APPROVED}\\Run`,
  'hkcu-folder': `HKCU:\\${APPROVED}\\StartupFolder`,
};

async function listStartupApps() {
  const ps = `
$ErrorActionPreference = 'SilentlyContinue'
$items = New-Object System.Collections.ArrayList

function Test-Approved($approvedKey, $name) {
  $v = (Get-ItemProperty -LiteralPath $approvedKey -Name $name).$name
  if ($v -is [byte[]] -and $v.Length -gt 0) { return (($v[0] -band 1) -eq 0) }
  return $true
}

function Add-RunKey($runKey, $approvedKey, $source, $scope, $canToggle) {
  $key = Get-Item -LiteralPath $runKey
  if (-not $key) { return }
  foreach ($n in $key.GetValueNames()) {
    if (-not $n) { continue }
    [void]$items.Add([PSCustomObject]@{
      id = "$($source)::$n"; source = $source; name = $n
      command = [string]$key.GetValue($n); scope = $scope
      enabled = (Test-Approved $approvedKey $n); canToggle = $canToggle
    })
  }
}

function Add-Folder($folder, $approvedKey, $source, $scope, $canToggle) {
  if (-not $folder -or -not (Test-Path -LiteralPath $folder)) { return }
  foreach ($f in Get-ChildItem -LiteralPath $folder -File) {
    if ($f.Name -ieq 'desktop.ini') { continue }
    [void]$items.Add([PSCustomObject]@{
      id = "$($source)::$($f.Name)"; source = $source; name = $f.Name
      command = $f.FullName; scope = $scope
      enabled = (Test-Approved $approvedKey $f.Name); canToggle = $canToggle
    })
  }
}

$ap = '${APPROVED}'
Add-RunKey 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' "HKCU:\\$ap\\Run" 'hkcu-run' 'Usuario (HKCU)' $true
Add-Folder ([Environment]::GetFolderPath('Startup')) "HKCU:\\$ap\\StartupFolder" 'hkcu-folder' 'Usuario (carpeta Inicio)' $true

# Desactivados con el método anterior de XHANNIZER0 (se movían fuera de Run)
$legacy = Get-Item -LiteralPath '${LEGACY_DISABLED}'
if ($legacy) {
  foreach ($n in $legacy.GetValueNames()) {
    if (-not $n) { continue }
    [void]$items.Add([PSCustomObject]@{
      id = "hkcu-run::$n"; source = 'hkcu-run'; name = $n
      command = [string]$legacy.GetValue($n); scope = 'Usuario (HKCU)'
      enabled = $false; canToggle = $true
    })
  }
}

# Del sistema: se muestran con su estado real, pero cambiarlos requiere administrador
Add-RunKey 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run' "HKLM:\\$ap\\Run" 'hklm-run' 'Sistema (HKLM)' $false
Add-RunKey 'HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run' "HKLM:\\$ap\\Run32" 'hklm-run32' 'Sistema 32 bits (HKLM)' $false
Add-Folder ([Environment]::GetFolderPath('CommonStartup')) "HKLM:\\$ap\\StartupFolder" 'hklm-folder' 'Sistema (carpeta Inicio)' $false

ConvertTo-Json -InputObject @($items) -Compress
`;
  const res = await runPowerShell(ps, 12000);
  if (!res.ok || !res.stdout) return { ok: true, items: [] };
  try {
    const parsed = JSON.parse(res.stdout);
    const list = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
    return { ok: true, items: list };
  } catch {
    return { ok: true, items: [] };
  }
}

function buildToggleScript({ name, enable, source = 'hkcu-run' }) {
  const approvedKey = TOGGLE_SOURCES[source];
  const lines = [
    "$ErrorActionPreference = 'Stop'",
    `$n = ${psData(name)}`,
    `$approved = ${psData(approvedKey)}`,
  ];
  if (source === 'hkcu-run') {
    lines.push(
      "$run = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'",
      `$legacy = ${psData(LEGACY_DISABLED)}`,
      // Entradas desactivadas con el método anterior: vuelven a Run antes de activarlas
      enable
        ? "$old = Get-ItemProperty -LiteralPath $legacy -Name $n -ErrorAction SilentlyContinue; if ($old) { Set-ItemProperty -LiteralPath $run -Name $n -Value $old.$n; Remove-ItemProperty -LiteralPath $legacy -Name $n }"
        : '',
      "if ($null -eq (Get-ItemProperty -LiteralPath $run -Name $n -ErrorAction SilentlyContinue)) { [Console]::Error.WriteLine('Esta entrada ya no existe en el inicio de Windows.'); exit 1 }"
    );
  } else {
    lines.push(
      "$file = Join-Path ([Environment]::GetFolderPath('Startup')) $n",
      "if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { [Console]::Error.WriteLine('Este acceso directo ya no existe en la carpeta Inicio.'); exit 1 }"
    );
  }
  lines.push(
    'if (-not (Test-Path -LiteralPath $approved)) { New-Item -Path $approved -Force | Out-Null }',
    enable
      ? '$bytes = [byte[]](2,0,0,0,0,0,0,0,0,0,0,0)'
      : '$bytes = [byte[]](@(3,0,0,0) + [BitConverter]::GetBytes([DateTime]::Now.ToFileTime()))',
    'New-ItemProperty -LiteralPath $approved -Name $n -PropertyType Binary -Value $bytes -Force | Out-Null',
    enable
      ? "Write-Output 'Aplicación reactivada en el inicio de Windows.'"
      : "Write-Output 'Aplicación desactivada del inicio de Windows (reversible en cualquier momento).'"
  );
  return lines.filter(Boolean).join('\n');
}

async function toggleStartupApp({ name, enable, backupId, source = 'hkcu-run' }) {
  if (!backupId) {
    return { ok: false, error: 'Se requiere una copia de seguridad vigente antes de modificar el inicio de Windows.' };
  }
  const rawName = String(name || '');
  if (!rawName || rawName.length > 256) return { ok: false, error: 'Nombre de entrada inválido.' };
  const src = source || 'hkcu-run';
  if (!TOGGLE_SOURCES[src]) {
    return { ok: false, error: 'Las entradas del sistema solo se pueden cambiar desde el Administrador de tareas como administrador.' };
  }
  if (src === 'hkcu-folder' && /[\\/:*?"<>|]|^\.\.?$/.test(rawName)) {
    return { ok: false, error: 'Nombre de archivo inválido.' };
  }

  const res = await runPowerShell(buildToggleScript({ name: rawName, enable: Boolean(enable), source: src }), 10000);
  const message = res.ok ? res.stdout : res.stderr || 'No se pudo modificar esta entrada de inicio.';
  return res.ok ? { ok: true, message } : { ok: false, message, error: message };
}

module.exports = {
  listStartupApps,
  toggleStartupApp,
  _internals: { buildToggleScript, TOGGLE_SOURCES },
};
