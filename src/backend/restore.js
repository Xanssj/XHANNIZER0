'use strict';

// Restauración real: antes de cada cambio se guarda el estado previo en el diario del respaldo
// (undo-journal.json) y «Deshacer» lo revierte en orden inverso.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { runPowerShell, runElevated, psData } = require('./powershell');
const {
  isSafeBackupId,
  readJournal,
  writeJournal,
  appendJournal,
  CLEAN_STRUCTURE_FOLDERS,
  ORGANIZE_GROUPS,
} = require('./safetyBackup');
const { toggleStartupApp } = require('./startupManager');
const { WIN11_TWEAKS } = require('./windowsAudit');
const { getPresetUndoTarget } = require('./storeAndPresets');
const { logAction } = require('./actionLog');

// ---------- Valores de registro que toca cada acción
const R = {
  gameMode: { path: 'HKCU:\\Software\\Microsoft\\GameBar', name: 'AllowAutoGameMode' },
  hags: { path: 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers', name: 'HwSchMode' },
  mouseSpeed: { path: 'HKCU:\\Control Panel\\Mouse', name: 'MouseSpeed' },
  mouseT1: { path: 'HKCU:\\Control Panel\\Mouse', name: 'MouseThreshold1' },
  mouseT2: { path: 'HKCU:\\Control Panel\\Mouse', name: 'MouseThreshold2' },
  hideExt: { path: 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced', name: 'HideFileExt' },
  showHidden: { path: 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced', name: 'Hidden' },
  clipboard: { path: 'HKCU:\\Software\\Microsoft\\Clipboard', name: 'EnableClipboardHistory' },
  adsId: { path: 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\AdvertisingInfo', name: 'Enabled' },
  appsLight: { path: 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', name: 'AppsUseLightTheme' },
  systemLight: { path: 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', name: 'SystemUsesLightTheme' },
};

const SETTING_TARGETS = {
  'win-gamemode': { label: 'Modo Juego', reg: [R.gameMode] },
  'win-hags': { label: 'HAGS (GPU)', reg: [R.hags] },
  'win-mouse-accel': { label: 'Aceleración del mouse', reg: [R.mouseSpeed, R.mouseT1, R.mouseT2] },
  'win-file-ext': { label: 'Extensiones de archivo', reg: [R.hideExt] },
  'win-clipboard': { label: 'Historial del portapapeles', reg: [R.clipboard] },
  'win-privacy-ads': { label: 'ID de publicidad', reg: [R.adsId] },
  'win-power-plan': { label: 'Plan de energía', reg: [], power: true },
  'win-dark-mode': { label: 'Modo oscuro', reg: [R.appsLight, R.systemLight] },
  'win-show-hidden': { label: 'Archivos ocultos', reg: [R.showHidden] },
  'win-ultimate-power': { label: 'Plan Máximo rendimiento', reg: [], power: true },
  'win-hibernation-off': { label: 'Hibernación (hiberfil.sys)', reg: [], hibernate: true },
};
for (const t of WIN11_TWEAKS) {
  SETTING_TARGETS[t.id] = { label: t.name, reg: t.values.map((v) => ({ path: v.path, name: v.name })), keys: t.keys || [] };
}

const PRESET_TARGETS = {
  'preset-gaming': { reg: [R.gameMode], power: true },
  'preset-dev': { reg: [R.hideExt], power: true },
  'preset-office': { reg: [R.hideExt], power: true },
};

// HKLM y HKCUSoftwarePolicies solo se pueden escribir con permisos de administrador
const isHklm = (p) => /^HKLM:/i.test(p) || /^HKCU:\\Software\\Policies/i.test(p);

// ---------- Registro
async function captureRegistry(targets) {
  if (!targets.length) return [];
  const ps = `
$out = foreach ($x in @(${psData(targets)})) {
  $item = Get-Item -LiteralPath $x.path -ErrorAction SilentlyContinue
  $n = if ($x.name -eq '(default)') { '' } else { $x.name }
  if ($item -and ($item.GetValueNames() -contains $n)) {
    [pscustomobject]@{ path = $x.path; name = $x.name; existed = $true; kind = [string]$item.GetValueKind($n); value = $item.GetValue($n, $null, 'DoNotExpandEnvironmentNames') }
  } else {
    [pscustomobject]@{ path = $x.path; name = $x.name; existed = $false }
  }
}
ConvertTo-Json -InputObject @($out) -Compress -Depth 4`;
  const r = await runPowerShell(ps, 12000);
  if (!r.ok) throw new Error('No se pudo leer el registro antes del cambio.');
  const parsed = JSON.parse(r.stdout || '[]');
  return Array.isArray(parsed) ? parsed : [parsed];
}

function restoreRegistryScript(values) {
  return `
foreach ($x in @(${psData(values)})) {
  if ($x.existed) {
    if (-not (Test-Path -LiteralPath $x.path)) { New-Item -Path $x.path -Force | Out-Null }
    $val = $x.value
    if ($x.kind -eq 'Binary') { $val = [byte[]]@($x.value) }
    if ($x.kind -eq 'MultiString') { $val = [string[]]@($x.value) }
    if ($x.name -eq '(default)') { Set-Item -LiteralPath $x.path -Value $val -ErrorAction Stop }
    else { Set-ItemProperty -LiteralPath $x.path -Name $x.name -Value $val -Type $x.kind -ErrorAction Stop }
  } else {
    if ($x.name -eq '(default)') {
      Clear-ItemProperty -LiteralPath $x.path -Name '(default)' -ErrorAction SilentlyContinue
    } else {
      Remove-ItemProperty -LiteralPath $x.path -Name $x.name -ErrorAction SilentlyContinue
    }
  }
}
# Un Remove silencioso de un valor inexistente no debe contar como fallo
exit 0`;
}

async function restoreRegistry(values) {
  const user = values.filter((v) => !isHklm(v.path));
  const system = values.filter((v) => isHklm(v.path));
  if (user.length) {
    const r = await runPowerShell(`$ErrorActionPreference = 'Stop'\n${restoreRegistryScript(user)}`, 12000);
    if (!r.ok) return { ok: false, note: 'No se pudo restaurar el registro del usuario.' };
  }
  if (system.length) {
    const r = await runElevated(restoreRegistryScript(system), 30000);
    if (!r.ok) return { ok: false, note: r.cancelled ? 'Elevación UAC cancelada.' : 'No se pudo restaurar el registro del sistema.' };
  }
  return { ok: true };
}

// ---------- Plan de energía
async function capturePowerPlan() {
  const r = await runPowerShell('powercfg /getactivescheme', 8000);
  const m = r.stdout.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  if (!m) throw new Error('No se pudo leer el plan de energía activo.');
  return m[0];
}

async function restorePowerPlan(guid) {
  if (!/^[0-9a-f-]{36}$/i.test(guid)) return { ok: false, note: 'Plan de energía inválido.' };
  const r = await runPowerShell(`powercfg /setactive ${guid}; if ($LASTEXITCODE -ne 0) { exit 1 }`, 8000);
  return r.ok ? { ok: true } : { ok: false, note: 'El plan de energía original ya no existe.' };
}

async function captureKeys(keys) {
  if (!keys.length) return [];
  const r = await runPowerShell(`ConvertTo-Json -InputObject @(foreach ($k in @(${psData(keys)})) { [pscustomobject]@{ path = $k; existed = [bool](Test-Path -LiteralPath $k) } }) -Compress`, 8000);
  if (!r.ok) throw new Error('No se pudo leer el registro antes del cambio.');
  const parsed = JSON.parse(r.stdout || '[]');
  return Array.isArray(parsed) ? parsed : [parsed];
}

async function restoreKeys(keys) {
  const created = keys.filter((k) => !k.existed).map((k) => k.path);
  if (!created.length) return { ok: true };
  const script = `foreach ($k in @(${psData(created)})) { if (Test-Path -LiteralPath $k) { Remove-Item -LiteralPath $k -Recurse -Force -ErrorAction Stop } }`;
  const r = created.some(isHklm) ? await runElevated(script, 30000) : await runPowerShell(`$ErrorActionPreference = 'Stop'
${script}`, 8000);
  return r.ok ? { ok: true } : { ok: false, note: r.cancelled ? 'Elevación UAC cancelada.' : 'No se pudieron quitar claves de registro creadas.' };
}

async function captureHibernate() {
  const r = await runPowerShell(
    `$v = (Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Power' -Name HibernateEnabled -ErrorAction SilentlyContinue).HibernateEnabled; if ($v -eq 1 -or (Test-Path "$env:SystemDrive\\hiberfil.sys")) { 'on' } else { 'off' }`,
    8000
  );
  return r.stdout.trim() === 'on';
}

async function restoreHibernate(wasEnabled) {
  const flag = wasEnabled ? 'on' : 'off';
  const r = await runElevated(`powercfg /h ${flag}; if ($LASTEXITCODE -ne 0) { exit 1 }`, 30000);
  return r.ok ? { ok: true } : { ok: false, note: r.cancelled ? 'Elevación UAC cancelada.' : 'No se pudo restaurar la hibernación.' };
}

async function captureSystemState(target) {
  const workspaceDirs = Array.isArray(target.workspaceDirs)
    ? target.workspaceDirs.filter((p) => !fs.existsSync(p))
    : [];
  return {
    registry: await captureRegistry(target.reg || []),
    keys: await captureKeys(target.keys || []),
    powerScheme: target.power ? await capturePowerPlan() : null,
    hibernateEnabled: target.hibernate ? await captureHibernate() : null,
    workspaceDirs,
  };
}

async function restoreSystemState(data) {
  const notes = [];
  let ok = true;
  if (data.registry?.length) {
    const r = await restoreRegistry(data.registry);
    if (!r.ok) { ok = false; notes.push(r.note); }
  }
  if (data.keys?.length) {
    const r = await restoreKeys(data.keys);
    if (!r.ok) { ok = false; notes.push(r.note); }
  }
  if (data.powerScheme) {
    const r = await restorePowerPlan(data.powerScheme);
    if (!r.ok) { ok = false; notes.push(r.note); }
  }
  if (typeof data.hibernateEnabled === 'boolean') {
    const r = await restoreHibernate(data.hibernateEnabled);
    if (!r.ok) { ok = false; notes.push(r.note); }
  }
  if (data.workspaceDirs?.length) {
    const r = restoreCleanStructure({ created: data.workspaceDirs });
    if (r.note) notes.push(r.note);
  }
  return { ok, note: notes.join(' ') };
}

// ---------- Bloatware (paquetes Appx)
async function captureAppx(fullNames) {
  const ps = `
$names = @(${psData(fullNames)})
$out = Get-AppxPackage | Where-Object { $names -contains $_.PackageFullName } | ForEach-Object {
  [pscustomobject]@{ name = $_.Name; fullName = $_.PackageFullName; family = $_.PackageFamilyName }
}
ConvertTo-Json -InputObject @($out) -Compress`;
  const r = await runPowerShell(ps, 15000);
  if (!r.ok) throw new Error('No se pudo leer la lista de apps instaladas.');
  const parsed = JSON.parse(r.stdout || '[]');
  return Array.isArray(parsed) ? parsed : [parsed];
}

async function stillInstalledAppx(names) {
  const ps = `
$names = @(${psData(names)})
ConvertTo-Json -InputObject @(Get-AppxPackage | Where-Object { $names -contains $_.Name } | ForEach-Object { $_.Name }) -Compress`;
  const r = await runPowerShell(ps, 15000);
  try {
    return new Set(JSON.parse(r.stdout || '[]'));
  } catch {
    return new Set();
  }
}

async function restoreAppx(packages) {
  const ps = `
$out = foreach ($p in @(${psData(packages)})) {
  if (Get-AppxPackage -Name $p.name) { [pscustomobject]@{ family = $p.family; status = 'present' }; continue }
  try {
    Add-AppxPackage -RegisterByFamilyName -MainPackage $p.family -ErrorAction Stop
    [pscustomobject]@{ family = $p.family; status = 'restored' }
  } catch {
    [pscustomobject]@{ family = $p.family; status = 'store' }
  }
}
ConvertTo-Json -InputObject @($out) -Compress`;
  const r = await runPowerShell(ps, 90000);
  let results = [];
  try {
    results = JSON.parse(r.stdout || '[]');
    if (!Array.isArray(results)) results = [results];
  } catch {
    results = packages.map((p) => ({ family: p.family, status: 'store' }));
  }
  const storeFamilies = results.filter((x) => x.status === 'store').map((x) => x.family);
  return {
    ok: storeFamilies.length === 0,
    storeFamilies,
    note: storeFamilies.length
      ? `${storeFamilies.length} app(s) deben reinstalarse desde Microsoft Store (se abrirá su ficha).`
      : '',
  };
}

// ---------- DNS
async function captureDns(adapterName) {
  const ps = `
$name = ${psData(adapterName)}
$a = Get-NetAdapter -Name $name -ErrorAction Stop
$reg = Get-ItemProperty -LiteralPath "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\\$($a.InterfaceGuid)" -ErrorAction SilentlyContinue
$static = [string]$reg.NameServer
@{ dhcp = [string]::IsNullOrWhiteSpace($static); servers = @($static -split '[ ,]' | Where-Object { $_ }) } | ConvertTo-Json -Compress`;
  const r = await runPowerShell(`$ErrorActionPreference = 'Stop'\n${ps}`, 12000);
  if (!r.ok) throw new Error('No se pudo leer la configuración DNS actual.');
  const data = JSON.parse(r.stdout);
  return { adapter: adapterName, dhcp: Boolean(data.dhcp), servers: [].concat(data.servers || []) };
}

async function restoreDns({ adapter, dhcp, servers }) {
  const ps = `
$d = ${psData({ adapter, dhcp, servers })}
if ($d.dhcp) {
  Set-DnsClientServerAddress -InterfaceAlias $d.adapter -ResetServerAddresses
} else {
  Set-DnsClientServerAddress -InterfaceAlias $d.adapter -ServerAddresses ([string[]]@($d.servers))
}
ipconfig /flushdns | Out-Null`;
  const r = await runElevated(ps, 30000);
  return r.ok ? { ok: true } : { ok: false, note: r.cancelled ? 'Elevación UAC cancelada.' : 'No se pudo restaurar el DNS.' };
}

// ---------- Carpetas y archivos
function captureCleanStructure(targetDir) {
  const base = targetDir || path.join(os.homedir(), 'XhanniWorkspace');
  const all = [base, ...CLEAN_STRUCTURE_FOLDERS.map((f) => path.join(base, f))];
  return { created: all.filter((p) => !fs.existsSync(p)) };
}

function restoreCleanStructure({ created }) {
  const kept = [];
  // Primero subcarpetas, luego la base; solo se borran si siguen vacías
  for (const dir of [...created].sort((a, b) => b.length - a.length)) {
    try {
      if (fs.existsSync(dir)) fs.rmdirSync(dir);
    } catch {
      kept.push(path.basename(dir));
    }
  }
  return kept.length
    ? { ok: true, note: `Se conservaron carpetas con contenido nuevo: ${kept.join(', ')}.` }
    : { ok: true };
}

function captureOrganize(targetDir) {
  const dir = targetDir || path.join(os.homedir(), 'Downloads');
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name)
    : [];
  const groupsExisting = Object.keys(ORGANIZE_GROUPS).filter((g) => fs.existsSync(path.join(dir, g)));
  return { dir, files, groupsExisting };
}

function finalizeOrganize(snap) {
  const moves = [];
  for (const name of snap.files) {
    if (fs.existsSync(path.join(snap.dir, name))) continue;
    const group = Object.keys(ORGANIZE_GROUPS).find((g) => fs.existsSync(path.join(snap.dir, g, name)));
    if (group) moves.push({ from: path.join(snap.dir, name), to: path.join(snap.dir, group, name) });
  }
  const groupsCreated = Object.keys(ORGANIZE_GROUPS)
    .filter((g) => !snap.groupsExisting.includes(g) && fs.existsSync(path.join(snap.dir, g)))
    .map((g) => path.join(snap.dir, g));
  return { moves, groupsCreated };
}

function restoreOrganize({ moves, groupsCreated }) {
  let back = 0;
  let skipped = 0;
  for (const m of moves) {
    try {
      if (fs.existsSync(m.to) && !fs.existsSync(m.from)) {
        fs.renameSync(m.to, m.from);
        back += 1;
      } else {
        skipped += 1;
      }
    } catch {
      skipped += 1;
    }
  }
  for (const dir of groupsCreated) {
    try {
      fs.rmdirSync(dir);
    } catch {
      // Tiene contenido nuevo: se conserva
    }
  }
  return {
    ok: skipped === 0,
    note: skipped ? `${back} archivo(s) devueltos; ${skipped} omitidos porque ya no estaban o el nombre está ocupado.` : `${back} archivo(s) devueltos a su lugar.`,
  };
}

// =========================================================================
// API: envolver una acción para que registre cómo deshacerla
// =========================================================================
async function prepareUndo(kind, payload) {
  switch (kind) {
    case 'windows-setting': {
      const target = SETTING_TARGETS[payload.settingId];
      if (!target) return null; // p. ej. «abrir pantalla»: no cambia nada
      return { type: 'system', label: `Ajuste de Windows: ${target.label}`, data: await captureSystemState(target) };
    }
    case 'preset': {
      const target = getPresetUndoTarget(payload, payload.system || null) || PRESET_TARGETS[payload.presetId] || { reg: [], power: true };
      return { type: 'system', label: target.label || `Optimización de preset (${payload.presetId || 'general'})`, data: await captureSystemState(target) };
    }
    case 'startup':
      return { type: 'startup', label: `${payload.enable ? 'Reactivar' : 'Desactivar'} en inicio: ${payload.name}`, data: { name: String(payload.name || ''), enable: Boolean(payload.enable), source: payload.source || 'hkcu-run' } };
    case 'bloatware': {
      const list = Array.isArray(payload.packageFullNames) ? payload.packageFullNames.map(String) : [];
      return { type: 'appx', label: 'Eliminar bloatware', data: { packages: await captureAppx(list) } };
    }
    case 'network':
      if (payload.action === 'flush-dns') return null;
      return { type: 'dns', label: `Cambio de DNS en ${payload.adapterName}`, data: await captureDns(String(payload.adapterName || '')) };
    case 'disk':
      if (payload.actionId === 'create-clean-structure') {
        return { type: 'folders', label: 'Crear estructura de carpetas', data: captureCleanStructure(payload.targetDir) };
      }
      if (payload.actionId === 'organize-downloads') {
        return { type: 'organize', label: 'Organizar Descargas', snapshot: captureOrganize(payload.targetDir) };
      }
      if (payload.actionId === 'clean-temp-cache') {
        return { type: 'note', irreversible: true, label: 'Limpieza de temporales (no reversible)', data: {} };
      }
      return null;
    default:
      return null;
  }
}

async function finalizeUndo(prepared) {
  if (prepared.type === 'organize') {
    const data = finalizeOrganize(prepared.snapshot);
    if (!data.moves.length && !data.groupsCreated.length) return null;
    return { type: 'organize', label: `${prepared.label} (${data.moves.length} archivos)`, data };
  }
  if (prepared.type === 'appx') {
    const present = await stillInstalledAppx(prepared.data.packages.map((p) => p.name));
    const removed = prepared.data.packages.filter((p) => !present.has(p.name));
    if (!removed.length) return null;
    return { type: 'appx', label: `${prepared.label} (${removed.length} apps)`, data: { packages: removed } };
  }
  if (prepared.type === 'folders' && !prepared.data.created.length) return null;
  return { type: prepared.type, label: prepared.label, irreversible: prepared.irreversible, data: prepared.data };
}

// Ejecuta `run` guardando antes el estado previo. Si no se puede capturar, la acción NO se aplica.
async function withUndo(backupId, kind, payload, run) {
  let prepared;
  try {
    prepared = await prepareUndo(kind, payload || {});
  } catch (err) {
    const msg = `Acción cancelada: ${err.message} No se modificó nada.`;
    return { ok: false, error: msg, message: msg };
  }
  const res = await run();
  if (res?.ok && prepared) {
    try {
      const entry = await finalizeUndo(prepared);
      if (entry) appendJournal(backupId, entry);
    } catch {
      // El cambio ya se aplicó; el fallo del diario no debe ocultar el resultado
    }
  }
  logAction(kind, {
    label: prepared?.label || payload?.settingId || payload?.actionId || payload?.action || kind,
    backupId,
    ok: Boolean(res?.ok),
    reversible: Boolean(prepared && !prepared.irreversible),
  });
  return res;
}

async function restoreEntry(entry, backupId) {
  switch (entry.type) {
    case 'system':
      return restoreSystemState(entry.data);
    case 'startup': {
      const r = await toggleStartupApp({ name: entry.data.name, enable: !entry.data.enable, source: entry.data.source || 'hkcu-run', backupId });
      return r.ok ? { ok: true } : { ok: false, note: r.message || 'No se pudo revertir la entrada de inicio.' };
    }
    case 'appx':
      return restoreAppx(entry.data.packages);
    case 'dns':
      return restoreDns(entry.data);
    case 'folders':
      return restoreCleanStructure(entry.data);
    case 'organize':
      return restoreOrganize(entry.data);
    default:
      return { ok: false, note: 'Tipo de cambio desconocido.' };
  }
}

function pendingEntries(backupId) {
  return readJournal(backupId).entries.filter((e) => !e.restoredAt && !e.irreversible);
}

// Revierte todos los cambios pendientes del respaldo, del más reciente al más antiguo.
async function restoreBackup(backupId) {
  if (!isSafeBackupId(backupId)) return { ok: false, error: 'ID de respaldo inválido.' };
  const journal = readJournal(backupId);
  const pending = journal.entries.filter((e) => !e.restoredAt && !e.irreversible).sort((a, b) => b.seq - a.seq);
  if (!pending.length) return { ok: false, error: 'Este respaldo no tiene cambios pendientes por deshacer.' };

  const results = [];
  const storeFamilies = [];
  for (const entry of pending) {
    let r;
    try {
      r = await restoreEntry(entry, backupId);
    } catch (err) {
      r = { ok: false, note: err.message };
    }
    if (r.storeFamilies) storeFamilies.push(...r.storeFamilies);
    // Las apps que se mandan a la Store también cuentan como gestionadas
    if (r.ok || r.storeFamilies?.length) {
      entry.restoredAt = new Date().toISOString();
    }
    entry.restoreNote = r.note || '';
    results.push({ label: entry.label, ok: r.ok, note: r.note || '' });
    writeJournal(backupId, journal);
  }

  const failed = results.filter((r) => !r.ok).length;
  logAction('restore', { backupId, total: results.length, failed });
  return {
    ok: failed === 0,
    results,
    storeFamilies,
    message: failed === 0
      ? `Se deshicieron ${results.length} cambio(s).`
      : `Se deshicieron ${results.length - failed} de ${results.length} cambio(s). Revisa los detalles.`,
  };
}

// Revierte un único ajuste específico del respaldo sin afectar los demás cambios pendientes.
async function restoreBackupEntry(backupId, seq) {
  if (!isSafeBackupId(backupId)) return { ok: false, error: 'ID de respaldo inválido.' };
  const seqNum = Number(seq);
  if (!Number.isInteger(seqNum) || seqNum <= 0) {
    return { ok: false, error: 'Entrada de respaldo inválida.' };
  }
  const journal = readJournal(backupId);
  const entry = journal.entries.find((e) => e.seq === seqNum);
  if (!entry) return { ok: false, error: 'No se encontró ese ajuste en el respaldo.' };
  if (entry.irreversible) return { ok: false, error: 'Este cambio no es reversible.' };
  if (entry.restoredAt) return { ok: false, error: 'Este ajuste ya fue deshecho.' };

  let r;
  try {
    r = await restoreEntry(entry, backupId);
  } catch (err) {
    r = { ok: false, note: err.message };
  }
  const storeFamilies = r.storeFamilies ? [...r.storeFamilies] : [];
  if (r.ok || storeFamilies.length) {
    entry.restoredAt = new Date().toISOString();
  }
  entry.restoreNote = r.note || '';
  writeJournal(backupId, journal);

  const failed = r.ok ? 0 : 1;
  logAction('restore', { backupId, seq: seqNum, label: entry.label, total: 1, failed });
  return {
    ok: failed === 0,
    results: [{ seq: entry.seq, label: entry.label, ok: Boolean(r.ok), note: r.note || '' }],
    storeFamilies,
    ...(failed === 0
      ? { message: `Se deshizo «${entry.label}».` }
      : {
          error: r.note || `No se pudo deshacer «${entry.label}».`,
          message: `No se pudo deshacer «${entry.label}».${r.note ? ` ${r.note}` : ''}`,
        }),
  };
}

module.exports = {
  withUndo,
  restoreBackup,
  restoreBackupEntry,
  pendingEntries,
  // Solo para pruebas
  _internals: { captureSystemState, restoreSystemState, SETTING_TARGETS, captureRegistry, restoreRegistry, captureKeys, restoreKeys, capturePowerPlan, restorePowerPlan, captureAppx, stillInstalledAppx, captureDns },
};
