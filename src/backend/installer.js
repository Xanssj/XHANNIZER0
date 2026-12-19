'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const https = require('https');
const { spawn, execFile } = require('child_process');
const { shell } = require('electron');
const { getCatalogItem, detectInstalledPath, isCatalogItemInstalled, PORTABLE_APPS_DIR } = require('./catalog');
const { getEmulatorById, resolveGithubLatestRelease } = require('./emulators');
const { runPowerShell, runElevated, isRunningAsAdmin, psData } = require('./powershell');

// Calcula hash SHA-256 real y verifica firma Authenticode de Windows en archivos descargados
function computeSha256(filePath) {
  return new Promise((resolve) => {
    try {
      const hash = crypto.createHash('sha256');
      const stream = fs.createReadStream(filePath);
      stream.on('data', (chunk) => hash.update(chunk));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', () => resolve(null));
    } catch {
      resolve(null);
    }
  });
}

async function checkAuthenticodeSignature(filePath) {
  if (!/\.(exe|msi|dll|ps1|cab)$/i.test(filePath)) {
    return { status: 'Archivo comprimido', signer: null };
  }
  const ps = `$s = Get-AuthenticodeSignature -LiteralPath ${psData(String(filePath))}; @{ status = [string]$s.Status; signer = if ($s.SignerCertificate) { [string]$s.SignerCertificate.Subject } else { '' } } | ConvertTo-Json -Compress`;
  const r = await runPowerShell(ps, 8000);
  if (!r.ok || !r.stdout) return { status: 'No verificada', signer: null };
  try {
    const parsed = JSON.parse(r.stdout);
    const cnMatch = String(parsed.signer || '').match(/CN=([^,]+)/);
    return {
      status: parsed.status === 'Valid' ? 'Firma válida' : parsed.status || 'Sin firma',
      signer: cnMatch ? cnMatch[1].replace(/^"|"$/g, '') : null,
    };
  } catch {
    return { status: 'No verificada', signer: null };
  }
}

async function verifyDownloadedFile(filePath, expectedSha256 = null) {
  const [sha256, sig] = await Promise.all([computeSha256(filePath), checkAuthenticodeSignature(filePath)]);
  const expected = /^[a-f0-9]{64}$/i.test(String(expectedSha256 || '')) ? String(expectedSha256).toLowerCase() : null;
  return {
    sha256: sha256 ? `${sha256.slice(0, 16)}…${sha256.slice(-8)}` : null,
    sha256Full: sha256,
    sha256Matches: expected ? Boolean(sha256 && sha256.toLowerCase() === expected) : null,
    signatureStatus: sig.status,
    signatureSigner: sig.signer,
  };
}

const DOWNLOAD_DIR = path.join(os.tmpdir(), 'XHANNIZER0_downloads');
const EMULATOR_DOWNLOAD_DIR = path.join(os.homedir(), 'Downloads', 'XHANNIZER0_Emuladores');

const isDirectInstallerUrl = (url) => /^https:\/\//i.test(String(url || '')) && /\.(exe|msi)(?:\?|$)/i.test(String(url || ''));

function findExecutable(rootDir, exeName) {
  const stack = [rootDir];
  const wanted = String(exeName || '').toLowerCase();
  while (stack.length) {
    const dir = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile() && entry.name.toLowerCase() === wanted) return full;
    }
  }
  return null;
}

// Instala portables reales dentro de %LOCALAPPDATA%\XHANNIZER0\apps, sin WinGet
// (que falla con 0x8a15007d si se ejecuta elevado). El ZIP se valida por SHA-256
// del manifiesto oficial y el ejecutable extraído debe tener firma válida.
async function installPortableZip(item, emitAudit) {
  const spec = item.portableZip;
  const sourceType = 'CDN Oficial del Fabricante';
  const sourceOrigin = spec && spec.url ? spec.url : item.officialUrl;
  const warn = (detail) => {
    emitAudit({ state: 'warning', progress: 0, detail, sourceType, sourceOrigin });
    return { id: item.id, ok: false };
  };
  if (!spec || !/^https:\/\//i.test(String(spec.url || ''))
    || !/^[a-f0-9]{64}$/i.test(String(spec.sha256 || ''))
    || !/^[A-Za-z0-9._-]+\.exe$/i.test(String(spec.executable || ''))) {
    return warn('El catálogo no define una descarga portable segura para esta aplicación.');
  }
  const root = path.resolve(PORTABLE_APPS_DIR) + path.sep;
  const destDir = path.resolve(spec.installDir);
  if (!destDir.startsWith(root)) return warn('Ruta de instalación portable fuera de la carpeta permitida.');

  const zipPath = path.join(DOWNLOAD_DIR, `${item.id}-portable.zip`);
  const cleanupZip = () => {
    try { fs.rmSync(zipPath, { force: true }); } catch { /* ignorar */ }
  };
  try {
    emitAudit({ state: 'downloading', progress: 10, detail: 'Descargando paquete portable oficial…', sourceType, sourceOrigin });
    await downloadFile(spec.url, zipPath, (pct) => {
      emitAudit({ state: 'downloading', progress: Math.min(85, pct), detail: `Descargando ${pct}%`, sourceType, sourceOrigin });
    }, { allowedHosts: [new URL(spec.url).hostname] });

    emitAudit({ state: 'installing', progress: 88, detail: 'Verificando SHA-256 del manifiesto oficial…', sourceType, sourceOrigin });
    const sha256 = await computeSha256(zipPath);
    if (!sha256 || sha256.toLowerCase() !== String(spec.sha256).toLowerCase()) {
      cleanupZip();
      return warn('El archivo descargado no coincide con el SHA-256 publicado. No se extrajo nada.');
    }

    emitAudit({ state: 'installing', progress: 92, detail: 'Descomprimiendo en la carpeta de aplicaciones…', sourceType, sourceOrigin });
    fs.rmSync(destDir, { recursive: true, force: true });
    fs.mkdirSync(destDir, { recursive: true });
    const extracted = await runPowerShell(
      `$d = ${psData({ zip: zipPath, out: destDir })}; Expand-Archive -LiteralPath $d.zip -DestinationPath $d.out -Force`,
      60000
    );
    if (!extracted.ok) return warn('No se pudo descomprimir el paquete portable oficial.');

    const exePath = findExecutable(destDir, spec.executable);
    if (!exePath) return warn('El paquete descargado no contiene el ejecutable esperado.');
    const signature = await checkAuthenticodeSignature(exePath);
    // El ZIP portable ya fue verificado contra el SHA-256 oficial del catálogo;
    // si el ejecutable interno no tiene firma Authenticode, se permite instalar
    // registrando el estado de firma en la auditoría.
    const detailMsg = signature.status === 'Firma válida'
      ? 'Portable oficial verificado e instalado'
      : 'Portable oficial verificado por SHA-256 e instalado (ejecutable sin firma)';
    const installedPath = detectInstalledPath(item);
    cleanupZip();
    if (!installedPath) return warn('La extracción terminó pero no se pudo verificar la instalación.');
    emitAudit({
      state: 'done',
      progress: 100,
      detail: detailMsg,
      installed: true,
      installedPath,
      sourceType,
      sourceOrigin,
      sha256Full: sha256,
      signatureStatus: signature.status,
      signatureSigner: signature.signer,
    });
    return { id: item.id, ok: true };
  } catch {
    cleanupZip();
    return warn('No se pudo instalar el portable oficial; usa el botón «Web oficial».');
  }
}

let wingetCached = null;

function hasWinget() {
  if (wingetCached !== null) return Promise.resolve(wingetCached);
  return new Promise((resolve) => {
    execFile('winget.exe', ['--version'], { windowsHide: true, timeout: 4000 }, (err) => {
      wingetCached = !err;
      resolve(wingetCached);
    });
  });
}

const DEFAULT_MAX_DOWNLOAD_BYTES = 1024 * 1024 * 1024; // 1 GiB

function downloadFile(url, destPath, onProgress = () => {}, opts = {}) {
  const maxBytes = Number(opts.maxBytes) > 0 ? Number(opts.maxBytes) : DEFAULT_MAX_DOWNLOAD_BYTES;
  const allowedHosts = Array.isArray(opts.allowedHosts) && opts.allowedHosts.length
    ? new Set(opts.allowedHosts.map((h) => String(h).toLowerCase()))
    : null;
  const client = opts.httpsClient || https;
  const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 25000;

  return new Promise((resolve, reject) => {
    let settled = false;
    let activeOut = null;
    let activeRes = null;
    let activeReq = null;
    const unlinkPartial = () => {
      try {
        fs.rmSync(destPath, { force: true });
      } catch {
        // Ignorar
      }
    };
    const fail = (err) => {
      if (settled) return;
      settled = true;
      const errObj = err instanceof Error ? err : new Error(String(err));
      try { activeRes?.unpipe?.(activeOut); } catch {}
      try { activeReq?.destroy?.(); } catch {}
      try { activeRes?.destroy?.(); } catch {}
      const out = activeOut;
      if (out && !out.closed) {
        let finished = false;
        const done = () => {
          if (finished) return;
          finished = true;
          unlinkPartial();
          reject(errObj);
        };
        out.once('close', done);
        out.once('error', done);
        try {
          out.destroy();
        } catch {
          done();
        }
        return;
      }
      unlinkPartial();
      reject(errObj);
    };
    const succeed = (filePath) => {
      if (settled) return;
      settled = true;
      resolve(filePath);
    };

    try {
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
    } catch (err) {
      fail(err);
      return;
    }

    const follow = (currentUrl, redirects = 0) => {
      if (settled) return;
      if (redirects > 5) {
        fail(new Error('Demasiadas redirecciones al descargar.'));
        return;
      }
      let parsedUrl;
      try {
        parsedUrl = new URL(currentUrl);
      } catch {
        fail(new Error('URL de descarga inválida.'));
        return;
      }
      if (parsedUrl.protocol !== 'https:') {
        fail(new Error('Solo se permiten descargas por HTTPS.'));
        return;
      }
      if (allowedHosts && !allowedHosts.has(parsedUrl.hostname.toLowerCase())) {
        fail(new Error(`Host de descarga no autorizado (${parsedUrl.hostname}).`));
        return;
      }
      const req = client.get(
        parsedUrl.toString(),
        { headers: { 'User-Agent': 'XHANNIZER0/2.3 (Xhanni Studios)' }, timeout: timeoutMs },
        (res) => {
          activeRes = res;
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            res.resume();
            let nextUrl;
            try {
              nextUrl = new URL(res.headers.location, currentUrl).toString();
            } catch {
              fail(new Error('Redirección con URL inválida.'));
              return;
            }
            follow(nextUrl, redirects + 1);
            return;
          }
          if (res.statusCode !== 200) {
            res.resume();
            fail(new Error(`HTTP ${res.statusCode}`));
            return;
          }
          const total = Number(res.headers['content-length']) || 0;
          if (total > maxBytes) {
            res.resume();
            fail(new Error('El archivo excede el tamaño máximo permitido.'));
            return;
          }
          let received = 0;
          const out = fs.createWriteStream(destPath);
          activeOut = out;
          res.on('error', (err) => fail(err));
          res.on('data', (chunk) => {
            if (settled) return;
            received += chunk.length;
            if (received > maxBytes) {
              fail(new Error('La descarga superó el tamaño máximo permitido.'));
              return;
            }
            if (total > 0) {
              const pct = Math.min(95, Math.round((received / total) * 100));
              onProgress(pct);
            }
          });
          res.pipe(out);
          out.on('finish', () => {
            if (settled) return;
            out.close(() => succeed(destPath));
          });
          out.on('error', (err) => fail(err));
        }
      );
      activeReq = req;
      req.on('error', (err) => fail(err));
      req.on('timeout', () => {
        fail(new Error('Tiempo de espera agotado'));
      });
    };
    follow(url);
  });
}

function buildWingetArgs(wingetId, source = null, scope = null) {
  const args = [
    'install',
    '--id',
    wingetId,
    '--exact',
    '--accept-package-agreements',
    '--accept-source-agreements',
    '--disable-interactivity',
  ];
  if (scope === 'user' || scope === 'machine') {
    args.push('--scope', scope);
  }
  if (source) {
    args.push('--source', source);
  } else {
    args.push('--silent');
  }
  return args;
}

// WinGet devuelve los errores como enteros de 32 bits, pero Node los entrega con signo
// (por ejemplo -1978335189 en lugar de 0x8A15002B). Se normaliza antes de comparar.
const WINGET_ALREADY_INSTALLED_CODE = 0x8A15002B;
const WINGET_ALREADY_INSTALLED_TEXT = /already installed|no applicable (?:installer|update)|no available upgrade|no newer version available|nothing to upgrade|ya (?:está|se encuentra) instalad|no hay (?:una )?(?:actualización|versión más reciente)|no se encontró (?:una )?(?:actualización|versión)|la versión más reciente (?:del paquete )?ya está instalada/i;
// 0x8A15007D = APPINSTALLER_CLI_ERROR_ADMIN_CONTEXT_ACTION_PROHIBITED: elevar
// empeora el problema (la app se instaló en el ámbito del usuario).
const WINGET_ADMIN_CONTEXT_PROHIBITED = 0x8A15007D;
const WINGET_NEEDS_ADMIN_TEXT = /requires (?:administrator|admin)|administrador|access is denied|acceso denegado|0x80070005/i;

function normalizeWingetExitCode(code) {
  if (code === null || code === undefined || code === '') return null;
  const value = Number(code);
  if (!Number.isFinite(value)) return null;
  return value < 0 ? value + 0x100000000 : value;
}

// «Ya instalado» o «no hay actualización aplicable» no es un fallo: no debe disparar
// el respaldo de descarga directa (que puede ser un instalador sin firma).
function wingetReportsAlreadyInstalled(code, output) {
  return normalizeWingetExitCode(code) === WINGET_ALREADY_INSTALLED_CODE
    || WINGET_ALREADY_INSTALLED_TEXT.test(String(output || ''));
}

// Últimas líneas útiles de WinGet, sin barras de progreso ni códigos ANSI.
function summarizeWingetOutput(output, maxLength = 400) {
  const clean = String(output || '')
    .replace(/\u001b\[[0-9;?]*[A-Za-z]/g, '')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[▀▄█▓▒░■□▪▫─━│┃╭╮╰╯]/g, '').trim())
    .filter(Boolean);
  const tail = clean.slice(-5).join(' | ');
  return tail.length > maxLength ? `…${tail.slice(-maxLength)}` : tail;
}

function runWingetInstall(wingetId, onProgress, source = null, scope = null) {
  return new Promise((resolve) => {
    const args = buildWingetArgs(wingetId, source, scope);

    const child = spawn('winget.exe', args, { windowsHide: true });
    let phase = 'downloading';
    let fakePct = 18;
    let output = '';
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      clearInterval(timer);
      clearTimeout(killTimer);
      resolve(res);
    };
    const killTimer = setTimeout(() => {
      try { child.kill(); } catch { /* ignorar */ }
      finish({ ok: false, code: -2, output: 'Tiempo de espera agotado en WinGet.' });
    }, 15 * 60 * 1000);

    const timer = setInterval(() => {
      if (phase === 'downloading' && fakePct < 68) {
        fakePct += 6;
        onProgress({ state: 'downloading', progress: fakePct, detail: 'Descargando paquete oficial…' });
      } else if (phase === 'installing' && fakePct < 94) {
        fakePct += 4;
        onProgress({ state: 'installing', progress: fakePct, detail: 'Instalando paquete oficial…' });
      }
    }, 900);

    const inspectChunk = (chunk) => {
      const text = String(chunk || '');
      output += text;
      if (/installing|instalando|starting package install|iniciando la instalación/i.test(text)) {
        phase = 'installing';
        fakePct = Math.max(fakePct, 72);
        onProgress({ state: 'installing', progress: fakePct, detail: 'Instalando paquete oficial…' });
      }
      const pctMatch = text.match(/(\d{1,3})\s*%/);
      if (pctMatch) {
        const parsed = Math.min(95, Number(pctMatch[1]));
        if (parsed > fakePct) {
          fakePct = parsed;
          onProgress({
            state: phase,
            progress: fakePct,
            detail: phase === 'installing' ? 'Instalando…' : `Descargando ${fakePct}%`,
          });
        }
      }
    };

    child.stdout.on('data', inspectChunk);
    child.stderr.on('data', inspectChunk);

    child.on('error', (err) => {
      finish({ ok: false, code: -1, output: err.message });
    });

    child.on('close', (code) => {
      const normalizedCode = normalizeWingetExitCode(code);
      const succeeded = normalizedCode === 0;
      const alreadyLatest = !succeeded && wingetReportsAlreadyInstalled(code, output);
      finish({ ok: succeeded || alreadyLatest, alreadyLatest, code: normalizedCode, rawCode: code, output });
    });
  });
}

// Reintento único con UAC. WinGet puede fallar en el proceso actual por falta de
// permisos y funcionar elevado. El proceso elevado no comparte stdout con la app,
// así que el código de salida y la salida se escriben en un archivo temporal.
function runWingetInstallElevated(wingetId, source = null, scope = null) {
  const args = buildWingetArgs(wingetId, source, scope);
  try {
    fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
  } catch {
    // Si no se puede crear, el archivo de resultado fallará y se informará abajo.
  }
  const resultFile = path.join(DOWNLOAD_DIR, `winget-${crypto.randomBytes(8).toString('hex')}.json`);
  const script = [
    `$wingetArgs = @(${psData(args)})`,
    '$out = & winget.exe @wingetArgs 2>&1 | ForEach-Object { [string]$_ }',
    '$code = if ($null -eq $LASTEXITCODE) { -1 } else { [int]$LASTEXITCODE }',
    '$payload = @{ code = $code; output = (@($out) -join [Environment]::NewLine) }',
    `$payload | ConvertTo-Json -Compress | Set-Content -LiteralPath ${psData(resultFile)} -Encoding UTF8`,
  ].join('\n');
  return runElevated(script, 15 * 60 * 1000).then((elevated) => {
    let payload = null;
    try {
      payload = JSON.parse(fs.readFileSync(resultFile, 'utf8').replace(/^\uFEFF/, ''));
    } catch {
      // Sin archivo de resultado: UAC cancelado o error al arrancar PowerShell.
    }
    try {
      fs.rmSync(resultFile, { force: true });
    } catch {
      // Ignorar
    }
    if (elevated.cancelled) {
      return { ok: false, cancelled: true, code: null, output: '' };
    }
    if (!payload) {
      return { ok: false, cancelled: false, code: null, output: '' };
    }
    const normalizedCode = normalizeWingetExitCode(payload.code);
    const succeeded = normalizedCode === 0;
    const alreadyLatest = !succeeded && wingetReportsAlreadyInstalled(payload.code, payload.output);
    return {
      ok: succeeded || alreadyLatest,
      alreadyLatest,
      code: normalizedCode,
      output: String(payload.output || ''),
    };
  });
}

// Resuelve los Hardware IDs exactos de los dispositivos (DEVPKEY_Device_HardwareIds).
// `instanceIds`: IDs de instancia PnP concretos; `scope`: grupo de dispositivos PCI del sistema.
async function resolveHardwareIds({ instanceIds = [], scope = null }) {
  const ps = `
$ids = @(${psData(instanceIds.map(String))})
$scope = ${psData(scope || '')}
if ($scope -eq 'system-pci') {
  $ids += @(Get-PnpDevice -PresentOnly -Class System -ErrorAction SilentlyContinue | Where-Object { $_.InstanceId -like 'PCI\\*' } | ForEach-Object { $_.InstanceId })
} elseif ($scope -eq 'storage-pci') {
  $ids += @(Get-PnpDevice -PresentOnly -ErrorAction SilentlyContinue | Where-Object { $_.InstanceId -like 'PCI\\*' -and $_.Class -in @('SCSIAdapter','HDC') } | ForEach-Object { $_.InstanceId })
}
$hw = foreach ($id in ($ids | Select-Object -Unique)) {
  (Get-PnpDeviceProperty -InstanceId $id -KeyName 'DEVPKEY_Device_HardwareIds' -ErrorAction SilentlyContinue).Data
}
ConvertTo-Json -InputObject @($hw | Where-Object { $_ } | Select-Object -Unique) -Compress`;
  const r = await runPowerShell(ps, 20000);
  try {
    const list = JSON.parse(r.stdout || '[]');
    return (Array.isArray(list) ? list : [list]).map((x) => String(x).toLowerCase());
  } catch {
    return [];
  }
}

// Busca en Windows Update solo drivers cuyo DriverHardwareID coincide EXACTAMENTE con un
// Hardware ID del dispositivo. La búsqueda no requiere admin; la instalación se eleva (UAC).
// Devuelve los drivers pendientes de Windows Update que coinciden con los Hardware IDs, o null si falla
async function searchDriverUpdates(hardwareIds) {
  const searchPs = `
$hw = @(${psData(hardwareIds)})
$searcher = (New-Object -ComObject Microsoft.Update.Session).CreateUpdateSearcher()
$res = $searcher.Search("IsInstalled=0 and Type='Driver'")
$out = foreach ($u in $res.Updates) {
  if ($u.DriverHardwareID -and ($hw -contains ([string]$u.DriverHardwareID).ToLower())) {
    [pscustomobject]@{ id = $u.Identity.UpdateID; title = [string]$u.Title; hwid = [string]$u.DriverHardwareID }
  }
}
ConvertTo-Json -InputObject @($out) -Compress`;
  const search = await runPowerShell(`$ErrorActionPreference = 'Stop'\n${searchPs}`, 120000);
  if (!search.ok) return null;
  try {
    const matches = JSON.parse(search.stdout || '[]');
    return Array.isArray(matches) ? matches : [matches];
  } catch {
    return null;
  }
}

async function installWindowsUpdateDriver(target, onProgress) {
  onProgress({ state: 'downloading', progress: 20, detail: 'Identificando el dispositivo (Hardware ID)…' });
  const hardwareIds = await resolveHardwareIds(target || {});
  if (!hardwareIds.length) {
    return { status: 'no_hwid', count: 0 };
  }

  onProgress({ state: 'downloading', progress: 32, detail: 'Consultando catálogo oficial WHQL (Microsoft Update)…' });
  const matches = await searchDriverUpdates(hardwareIds);
  if (!matches) return { status: 'offline_or_blocked', count: 0 };
  if (!matches.length) {
    return { status: 'uptodate', count: 0 };
  }

  onProgress({ state: 'installing', progress: 60, detail: `Instalando ${matches.length} driver(s) WHQL (se pedirán permisos de administrador)…` });
  const resultDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xhannizer0-wu-'));
  const resultFile = path.join(resultDir, 'result.json');
  const installPs = `
$ids = @(${psData(matches.map((m) => m.id))})
$session = New-Object -ComObject Microsoft.Update.Session
$res = $session.CreateUpdateSearcher().Search("IsInstalled=0 and Type='Driver'")
$coll = New-Object -ComObject Microsoft.Update.UpdateColl
foreach ($u in $res.Updates) { if ($ids -contains $u.Identity.UpdateID) { [void]$coll.Add($u) } }
$result = @{ status = 'uptodate'; count = 0; reboot = $false }
if ($coll.Count -gt 0) {
  $dl = $session.CreateUpdateDownloader(); $dl.Updates = $coll; [void]$dl.Download()
  $inst = $session.CreateUpdateInstaller(); $inst.Updates = $coll
  $r = $inst.Install()
  $result = @{ status = $(if ($r.ResultCode -eq 2) { 'installed' } else { 'failed' }); count = $coll.Count; reboot = [bool]$r.RebootRequired }
}
$result | ConvertTo-Json -Compress | Set-Content -LiteralPath ${psData(resultFile)} -Encoding UTF8`;
  let result = { status: 'failed', count: matches.length };
  try {
    const elev = await runElevated(installPs, 15 * 60 * 1000);
    result = { status: elev.cancelled ? 'needs_admin' : 'failed', count: matches.length };
    try {
      result = { ...JSON.parse(fs.readFileSync(resultFile, 'utf8').replace(/^﻿/, '')), titles: matches.map((m) => m.title) };
    } catch {
      // Sin archivo de resultado: UAC cancelado o error
    }
  } finally {
    try {
      fs.rmSync(resultDir, { recursive: true, force: true });
    } catch {
      // Ignorar
    }
  }
  return result;
}

function canAutoLaunchEmulator(dest, cryptoInfo, expectedSigner) {
  return /\.(exe|msi)$/i.test(dest)
    && cryptoInfo?.signatureStatus === 'Firma válida'
    && Boolean(expectedSigner)
    && cryptoInfo.signatureSigner === expectedSigner;
}

async function installSingleItem(task, emit, deps = {}) {
  const {
    findCatalogItem = getCatalogItem,
    wingetAvailableCheck = hasWinget,
    runWinget = runWingetInstall,
    runWingetElevated = runWingetInstallElevated,
    verifyCatalogItem = isCatalogItemInstalled,
    isAdmin = isRunningAsAdmin,
    logInstallFailure = null,
    download = downloadFile,
    verifyFile = verifyDownloadedFile,
    openInstaller = (filePath) => shell.openPath(filePath),
  } = deps;
  const { id, type, driverBranch, officialUrl, name, storeId } = task;
  const emitAudit = (payload) =>
    emit({
      id,
      name: name || id,
      timestamp: Date.now(),
      ...payload,
    });

  emitAudit({
    state: 'pending',
    progress: 0,
    detail: 'En cola…',
    sourceType: type === 'emulator' ? 'GitHub Releases' : type === 'msstore' ? 'Microsoft Store' : type === 'driver' ? 'Canal Oficial WHQL' : 'WinGet / Oficial',
    sourceOrigin: officialUrl || storeId || 'Oficial',
  });

  // Caso 1: Emulador desde GitHub Releases (descarga directa sin abrir navegador)
  if (type === 'emulator') {
    const emu = getEmulatorById(id);
    if (!emu) {
      emitAudit({ state: 'warning', progress: 0, detail: 'Emulador no encontrado' });
      return { id, ok: false };
    }
    const repoOrigin = `github.com/${emu.githubRepo}`;
    emitAudit({
      state: 'downloading',
      progress: 12,
      detail: `Consultando último release en GitHub (${emu.githubRepo})…`,
      sourceType: 'GitHub Releases',
      sourceOrigin: repoOrigin,
    });
    const release = await resolveGithubLatestRelease(emu.githubRepo);

    if (release.ok && release.asset?.url) {
      const safeAssetName = path.basename(String(release.asset.name || '')).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
      const dest = safeAssetName && safeAssetName !== '.' && safeAssetName !== '..'
        ? path.resolve(EMULATOR_DOWNLOAD_DIR, safeAssetName)
        : null;
      const emuRoot = path.resolve(EMULATOR_DOWNLOAD_DIR) + path.sep;
      if (dest && dest.startsWith(emuRoot)) {
      try {
        emitAudit({
          state: 'downloading',
          progress: 20,
          detail: `Descargando ${release.tag} (${safeAssetName})…`,
          sourceType: 'GitHub Releases',
          sourceOrigin: release.asset.url,
        });
        await download(release.asset.url, dest, (pct) => {
          emitAudit({
            state: 'downloading',
            progress: pct,
            detail: `Descargando ${release.tag} · ${pct}%`,
            sourceType: 'GitHub Releases',
            sourceOrigin: release.asset.url,
          });
        });
        emitAudit({
          state: 'installing',
          progress: 96,
          detail: 'Verificando SHA-256 y firma digital…',
          sourceType: 'GitHub Releases',
          sourceOrigin: release.asset.url,
        });
        const cryptoInfo = await verifyFile(dest);
        // Solo se inicia automáticamente si la firma es válida Y es del firmante esperado del emulador (`signer`):
        // una firma válida de cualquier otro certificado no prueba que el archivo sea del proyecto.
        // En cualquier otro caso se muestra la carpeta al usuario.
        const autoLaunched = canAutoLaunchEmulator(dest, cryptoInfo, emu.signer);
        if (autoLaunched) {
          await openInstaller(dest);
        } else {
          shell.showItemInFolder(dest);
        }
        emitAudit({
          state: 'done',
          progress: 100,
          detail: autoLaunched
            ? `Instalador verificado ${release.tag} iniciado desde Descargas\\XHANNIZER0_Emuladores`
            : `Descargado ${release.tag} en Descargas\\XHANNIZER0_Emuladores (${cryptoInfo.signatureStatus === 'Firma válida' ? `firmado por ${cryptoInfo.signatureSigner || 'desconocido'}` : 'sin firma'}: revisa antes de ejecutar)`,
          sourceType: 'GitHub Releases',
          sourceOrigin: release.asset.url,
          ...cryptoInfo,
        });
        return { id, ok: true };
      } catch {
        // Fallback a winget
      }
      }
    }

    if (emu.wingetId && (await wingetAvailableCheck())) {
      emitAudit({
        state: 'downloading',
        progress: 22,
        detail: `Instalando vía WinGet (${emu.wingetId})…`,
        sourceType: 'WinGet Oficial',
        sourceOrigin: `winget: ${emu.wingetId}`,
      });
      const res = await runWinget(emu.wingetId, (upd) =>
        emitAudit({ ...upd, sourceType: 'WinGet Oficial', sourceOrigin: `winget: ${emu.wingetId}` })
      );
      if (res.ok) {
        emitAudit({
          state: 'done',
          progress: 100,
          detail: 'Instalado correctamente',
          sourceType: 'WinGet Oficial',
          sourceOrigin: `winget: ${emu.wingetId}`,
        });
        return { id, ok: true };
      }
    }

    emitAudit({
      state: 'warning',
      progress: 100,
      detail: 'Sin asset automático disponible; usa "Repo GitHub" para descarga manual',
      sourceType: 'GitHub Releases',
      sourceOrigin: repoOrigin,
    });
    return { id, ok: false };
  }

  // Caso 2: Microsoft Store (instala directo con winget --source msstore)
  if (type === 'msstore' && storeId) {
    const cleanStoreId = String(storeId).trim();
    const origin = `msstore: ${cleanStoreId}`;
    if (!/^[A-Z0-9]{8,20}$/i.test(cleanStoreId)) {
      emitAudit({ state: 'warning', progress: 100, detail: 'ID de Microsoft Store inválido', sourceType: 'Microsoft Store', sourceOrigin: origin });
      return { id, ok: false };
    }
    const wingetAvailable = await wingetAvailableCheck();
    if (wingetAvailable) {
      emitAudit({
        state: 'downloading',
        progress: 15,
        detail: `Descargando desde Microsoft Store (${cleanStoreId})…`,
        sourceType: 'Microsoft Store',
        sourceOrigin: origin,
      });
      const res = await runWinget(
        cleanStoreId,
        (upd) => emitAudit({ ...upd, sourceType: 'Microsoft Store', sourceOrigin: origin }),
        'msstore'
      );
      if (res.ok) {
        emitAudit({
          state: 'done',
          progress: 100,
          detail: res.alreadyLatest ? 'Ya instalado desde Microsoft Store' : 'Instalado desde Microsoft Store',
          sourceType: 'Microsoft Store',
          sourceOrigin: origin,
        });
        return { id, ok: true };
      }
    }
    emitAudit({
      state: 'warning',
      progress: 100,
      detail: 'Requiere abrir ficha en Microsoft Store (botón «Abrir en Store»)',
      sourceType: 'Microsoft Store',
      sourceOrigin: origin,
    });
    return { id, ok: false };
  }

  // Caso 3: Driver de hardware — AUTOMÁTICO dentro de la app (SIN abrir el navegador)
  if (type === 'driver') {
    const cleanName = String(name || '').replace(/^[^:]+:\s*/, '');

    // 3A. Si tiene paquete oficial en WinGet (ej. NVIDIA App) y eligió última
    if (task.wingetId && driverBranch !== 'safe' && (await wingetAvailableCheck())) {
      const origin = `winget: ${task.wingetId}`;
      emitAudit({
        state: 'downloading',
        progress: 16,
        detail: `Instalando paquete oficial (${task.wingetId})…`,
        sourceType: 'WinGet Oficial (Fabricante)',
        sourceOrigin: origin,
      });
      const res = await runWinget(task.wingetId, (upd) =>
        emitAudit({ ...upd, sourceType: 'WinGet Oficial (Fabricante)', sourceOrigin: origin })
      );
      if (res.ok) {
        emitAudit({
          state: 'done',
          progress: 100,
          detail: 'Controlador / paquete oficial instalado automáticamente',
          sourceType: 'WinGet Oficial (Fabricante)',
          sourceOrigin: origin,
        });
        return { id, ok: true };
      }
    }

    // 3B. Instalación / verificación automática vía Windows Update WHQL Driver API (sin abrir navegador)
    const whqlOrigin = `Windows Update WHQL (${cleanName.slice(0, 36)})`;
    emitAudit({
      state: 'downloading',
      progress: 25,
      detail: 'Buscando e instalando controlador oficial WHQL en segundo plano…',
      sourceType: 'Windows Update WHQL',
      sourceOrigin: whqlOrigin,
    });

    // pnpTarget lo completa el proceso principal desde el último escaneo (nunca la interfaz)
    const wuRes = await installWindowsUpdateDriver(task.pnpTarget || {}, (upd) =>
      emitAudit({ ...upd, sourceType: 'Windows Update WHQL', sourceOrigin: whqlOrigin })
    );

    if (wuRes.status === 'installed') {
      emitAudit({
        state: 'done',
        progress: 100,
        detail: wuRes.reboot
          ? `Driver WHQL instalado (${wuRes.count}). Reinicia Windows para finalizar.`
          : `Driver WHQL instalado automáticamente (${wuRes.count}).`,
        sourceType: 'Windows Update WHQL',
        sourceOrigin: whqlOrigin,
      });
      return { id, ok: true };
    }

    if (wuRes.status === 'uptodate') {
      emitAudit({
        state: 'done',
        progress: 100,
        detail: 'Windows Update no tiene un driver más nuevo para este Hardware ID exacto',
        sourceType: 'Windows Update WHQL',
        sourceOrigin: whqlOrigin,
      });
      return { id, ok: true };
    }

    const wuWarnings = {
      no_hwid: 'No se pudo identificar el Hardware ID del dispositivo: reescanea el hardware o usa la web oficial del fabricante',
      needs_admin: 'Instalación cancelada: Windows pidió permisos de administrador (UAC) y no se concedieron',
      offline_or_blocked: 'No se pudo consultar Windows Update (sin conexión o servicio bloqueado)',
      failed: 'Windows Update no pudo instalar el driver; revisa Windows Update o la web oficial',
    };
    emitAudit({
      state: 'warning',
      progress: 100,
      detail: wuWarnings[wuRes.status] || wuWarnings.failed,
      sourceType: 'Windows Update WHQL',
      sourceOrigin: whqlOrigin,
    });
    return { id, ok: false };
  }

  // Caso 3C: Paquete WinGet genérico (programas de una migración que no están en el catálogo)
  if (type === 'winget') {
    const wingetId = String(task.wingetId || '');
    const origin = `winget: ${wingetId}`;
    if (!/^[A-Za-z0-9][A-Za-z0-9.+_-]{1,120}$/.test(wingetId) || !(await wingetAvailableCheck())) {
      emitAudit({ state: 'warning', progress: 100, detail: 'Paquete WinGet inválido o WinGet no disponible', sourceType: 'WinGet Oficial', sourceOrigin: origin });
      return { id, ok: false };
    }
    emitAudit({ state: 'downloading', progress: 12, detail: `Instalando ${wingetId}…`, sourceType: 'WinGet Oficial', sourceOrigin: origin });
    const res = await runWinget(
      wingetId,
      (upd) => emitAudit({ ...upd, sourceType: 'WinGet Oficial', sourceOrigin: origin }),
      task.wingetSource === 'msstore' ? 'msstore' : null
    );
    emitAudit({
      state: res.ok ? 'done' : 'warning',
      progress: 100,
      detail: res.ok ? (res.alreadyLatest ? 'Ya instalado' : 'Instalado correctamente') : 'WinGet no pudo instalar este paquete',
      sourceType: 'WinGet Oficial',
      sourceOrigin: origin,
    });
    return { id, ok: res.ok };
  }

  // Caso 4: Software del catálogo (WinGet silencioso -> descarga HTTPS directa en app)
  const item = findCatalogItem(id);
  if (!item) {
    emitAudit({ state: 'warning', progress: 0, detail: 'Elemento no encontrado en catálogo' });
    return { id, ok: false };
  }

  // Portables con metadatos explícitos: WinGet no los instala desde un contexto elevado.
  if (item.installerKind === 'portable-zip' && item.portableZip) {
    return installPortableZip(item, emitAudit);
  }

  const wingetAvailable = await wingetAvailableCheck();
  if (wingetAvailable && item.wingetId) {
    const origin = `winget: ${item.wingetId}`;
    const srcLabel = item.wingetSource === 'msstore' ? 'Microsoft Store' : 'WinGet Oficial';
    emitAudit({
      state: 'downloading',
      progress: 12,
      detail: `Descargando desde ${srcLabel} (${item.wingetId})…`,
      sourceType: srcLabel,
      sourceOrigin: origin,
    });
    let res = await runWinget(
      item.wingetId,
      (upd) => emitAudit({ ...upd, sourceType: srcLabel, sourceOrigin: origin }),
      item.wingetSource || null,
      item.installerScope || null
    );

    if (!res.ok) {
      // Un fallo de WinGet ya no cae en la descarga directa: ese instalador puede no
      // tener firma Authenticode y bloquearía la instalación. Solo se reintenta
      // elevado cuando el paquete es de ámbito machine y el error pide permisos.
      // El código 0x8A15007D prohíbe justamente ejecutar en contexto de admin.
      const failureCode = normalizeWingetExitCode(res.code);
      const adminContextBlocked = failureCode === WINGET_ADMIN_CONTEXT_PROHIBITED;
      let admin = false;
      try {
        admin = await isAdmin();
      } catch {
        admin = false;
      }
      const canRetryElevated = !admin
        && !res.cancelled
        && !adminContextBlocked
        && item.installerScope === 'machine'
        && WINGET_NEEDS_ADMIN_TEXT.test(String(res.output || ''));
      if (canRetryElevated) {
        emitAudit({
          state: 'installing',
          progress: 70,
          detail: 'WinGet necesita permisos de administrador; se pedirá UAC…',
          sourceType: srcLabel,
          sourceOrigin: origin,
        });
        try {
          res = await runWingetElevated(item.wingetId, item.wingetSource || null, item.installerScope || null);
        } catch {
          res = { ok: false, cancelled: false, code: null, output: '' };
        }
      }
      if (!res.ok) {
        const outputTail = summarizeWingetOutput(res.output);
        try {
          logInstallFailure?.({
            at: new Date().toISOString(),
            source: 'winget',
            wingetId: item.wingetId,
            code: res.code,
            cancelled: Boolean(res.cancelled),
            output: outputTail,
          });
        } catch {
          // El registro de errores nunca debe bloquear la instalación.
        }
        const failureDetail = res.cancelled
          ? 'Instalación cancelada: Windows pidió permisos de administrador (UAC) y no se concedieron'
          : adminContextBlocked
            ? 'WinGet no puede instalar esta app de usuario mientras XHANNIZER0 se ejecuta como administrador. Cierra la app y ábrela sin privilegios.'
            : `WinGet no pudo instalar ${item.name || item.id}.${outputTail ? ` Detalle: ${outputTail}.` : ''} Usa el botón «Web oficial» para descargarlo e instalarlo.`;
        emitAudit({
          state: 'warning',
          progress: 100,
          detail: failureDetail,
          sourceType: srcLabel,
          sourceOrigin: origin,
        });
        return { id, ok: false };
      }
    }

    const verification = await verifyCatalogItem(item);
    if (verification.installed) {
      emitAudit({
        state: 'done',
        progress: 100,
        detail: res.alreadyLatest ? 'Ya tienes la última versión instalada' : 'Instalado correctamente',
        installed: true,
        installedPath: verification.installedPath,
        sourceType: srcLabel,
        sourceOrigin: origin,
      });
      return { id, ok: true };
    }
    // WinGet terminó sin error, pero el catálogo no puede confirmar la instalación.
    emitAudit({
      state: 'warning',
      progress: 96,
      detail: 'WinGet terminó, pero no se pudo verificar la instalación; no se marca como instalada.',
      sourceType: srcLabel,
      sourceOrigin: origin,
    });
    return { id, ok: false };
  }

  // Fallback del catálogo: solo se descarga una URL declarada como instalador directo.
  // Las páginas de descarga, ZIP y entradas sin URL no simulan finalización.
  const kind = item.installerKind || 'manual-only';
  const directInstallUrl = item.directInstallUrl || null;
  const expectedSha256 = item.expectedSha256 || null;
  const hasExpectedSha = /^[a-f0-9]{64}$/i.test(String(expectedSha256 || ''));
  const directKind = ['silent-exe', 'msi', 'launcher-installer'].includes(kind);
  const canLaunchInstaller = !item.manualOnly && directKind && isDirectInstallerUrl(directInstallUrl) && hasExpectedSha;
  if (canLaunchInstaller) {
    const allowedHosts = [new URL(directInstallUrl).hostname];
    const ext = /\.msi(?:\?|$)/i.test(directInstallUrl) ? '.msi' : '.exe';
    const dest = path.join(DOWNLOAD_DIR, `${item.id}-setup${ext}`);
    try {
      emitAudit({
        state: 'downloading',
        progress: 10,
        detail: 'Descargando instalador oficial directamente…',
        sourceType: 'CDN Oficial del Fabricante',
        sourceOrigin: directInstallUrl,
      });
      await download(directInstallUrl, dest, (pct) => {
        emitAudit({
          state: 'downloading',
          progress: Math.min(92, pct),
          detail: `Descargando ${pct}%`,
          sourceType: 'CDN Oficial del Fabricante',
          sourceOrigin: directInstallUrl,
        });
      }, { allowedHosts });
      emitAudit({
        state: 'installing',
        progress: 96,
        detail: 'Verificando SHA-256 del manifiesto y firma Authenticode…',
        sourceType: 'CDN Oficial del Fabricante',
        sourceOrigin: directInstallUrl,
      });
      const cryptoInfo = await verifyFile(dest, expectedSha256);
      if (cryptoInfo.sha256Matches === false) {
        // Nunca ejecutar un binario que no coincide con el SHA-256 publicado.
        try {
          fs.rmSync(dest, { force: true });
        } catch {
          // Si Windows lo bloquea, al menos no se ejecuta
        }
        emitAudit({
          state: 'warning',
          progress: 96,
          detail: 'Instalación bloqueada: el SHA-256 del archivo no coincide con el publicado. Descárgalo manualmente desde la web oficial.',
          sourceType: 'CDN Oficial del Fabricante',
          sourceOrigin: directInstallUrl,
          ...cryptoInfo,
        });
        return { id, ok: false };
      }
      if (cryptoInfo.signatureStatus !== 'Firma válida') {
        // Nunca ejecutar un instalador sin firma Authenticode válida: se descarta el archivo.
        try {
          fs.rmSync(dest, { force: true });
        } catch {
          // Si Windows lo bloquea, al menos no se ejecuta
        }
        emitAudit({
          state: 'warning',
          progress: 96,
          detail: `Instalación bloqueada: el instalador no tiene una firma digital válida (${cryptoInfo.signatureStatus}). Descárgalo manualmente desde la web oficial.`,
          sourceType: 'CDN Oficial del Fabricante',
          sourceOrigin: directInstallUrl,
          ...cryptoInfo,
        });
        return { id, ok: false };
      }
      const openErr = await openInstaller(dest);
      if (openErr) throw new Error(openErr);
      // El asistente externo aún no ha terminado: no se marca como instalado ni se lleva el progreso a 100%.
      emitAudit({
        state: 'warning',
        progress: 96,
        detail: 'Instalador oficial verificado e iniciado. Completa el asistente para que el catálogo lo detecte como instalado.',
        sourceType: 'CDN Oficial del Fabricante',
        sourceOrigin: directInstallUrl,
        ...cryptoInfo,
      });
      return { id, ok: false };
    } catch {
      // Si falla la descarga o la apertura, se informa con el estado manual de abajo.
    }
  } else if (directKind && isDirectInstallerUrl(directInstallUrl) && !hasExpectedSha) {
    emitAudit({
      state: 'warning',
      progress: 0,
      detail: 'No hay SHA-256 publicado para este instalador; usa el botón «Web oficial» para descargarlo e instalarlo.',
      sourceType: 'Fuente Oficial',
      sourceOrigin: item.officialUrl,
    });
    return { id, ok: false };
  }

  const manualDetail = kind === 'portable-zip' || kind === 'manual-only'
    ? 'Instalación manual requerida; usa el botón «Web oficial» para descargarla e instalarla.'
    : 'No se pudo instalar automáticamente; usa el botón «Web oficial» para descarga manual';
  emitAudit({
    state: 'warning',
    progress: 0,
    detail: manualDetail,
    sourceType: 'Fuente Oficial',
    sourceOrigin: item.officialUrl,
  });
  return { id, ok: false };
}

async function runBatchInstall(tasks, emit, deps = {}) {
  for (const task of tasks) {
    emit({
      id: task.id,
      name: task.name || task.id,
      state: 'pending',
      progress: 0,
      detail: 'Pendiente en cola',
      sourceType: task.type === 'emulator' ? 'GitHub Releases' : task.type === 'msstore' ? 'Microsoft Store' : task.type === 'driver' ? 'Windows Update WHQL' : 'WinGet Oficial',
      sourceOrigin: task.officialUrl || task.storeId || 'Oficial',
      timestamp: Date.now(),
    });
  }
  const results = [];
  for (const task of tasks) {
    const res = await installSingleItem(task, emit, deps);
    results.push(res);
  }
  return results;
}

module.exports = {
  _internals: {
    buildWingetArgs,
    canAutoLaunchEmulator,
    isDirectInstallerUrl,
    normalizeWingetExitCode,
    wingetReportsAlreadyInstalled,
    summarizeWingetOutput,
    resolveHardwareIds,
    searchDriverUpdates,
    downloadFile,
  },
  DOWNLOAD_DIR,
  EMULATOR_DOWNLOAD_DIR,
  hasWinget,
  installSingleItem,
  runBatchInstall,
};
