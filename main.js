// XHANNIZER0 — Xhanni Studios
// Utilidad post-formateo para Windows con estética macOS / Apple Design y arquitectura limpia.
'use strict';

const { app, BrowserWindow, ipcMain, shell, Menu, nativeTheme, dialog, Notification, session } = require('electron');
const fs = require('fs');
const path = require('path');
const https = require('https');

const { detectHardwareAndDrivers, getLastHardwareScan, getLiveSystemMetrics, formatNvidiaVersion, fetchJson } = require('./src/backend/hardware');
const { checkDriverUpdates, checkNvidiaLatest, nvidiaDeviceId, isNewerNvidiaVersion } = require('./src/backend/driverCheck');
const { getCatalogWithStatusAsync, getCatalogItem, setCatalogOverrides } = require('./src/backend/catalog');
const { getEmulatorsCatalog, resolveGithubLatestRelease } = require('./src/backend/emulators');
const { hasWinget, runBatchInstall } = require('./src/backend/installer');
const {
  BACKUP_ROOT,
  isSafeBackupId,
  createSafetyBackup,
  listBackups,
  verifyBackup,
  isProtectedSystemDir,
  scanDisksAndFolders,
  executeDiskOrFolderAction,
} = require('./src/backend/safetyBackup');
const {
  LOCAL_DRIVE_PATH_RE,
  isAllowedRendererNavigation,
  createAllowedExeRegistry,
  confirmOrFailClosed,
  isSafeDestinationDir,
} = require('./src/backend/securityGuards');
const {
  getFeaturedStoreApps,
  searchMicrosoftStore,
  buildHardwarePresets,
  applyPresetOptimizations,
} = require('./src/backend/storeAndPresets');
const { scanWindowsSettings, applyWindowsSetting, getWindowsSettingWarning } = require('./src/backend/windowsAudit');
const { listStartupApps, toggleStartupApp } = require('./src/backend/startupManager');
const {
  scanBloatware,
  removeBloatware,
  scanWingetUpgrades,
  runWingetUpgrade,
  uninstallWingetApp,
  scanNetworkAndDns,
  benchmarkDnsServers,
  applyNetworkAction,
} = require('./src/backend/postFormatTools');
const { withUndo, restoreBackup, restoreBackupEntry, pendingEntries } = require('./src/backend/restore');
const { isRunningAsAdmin, relaunchAsAdmin } = require('./src/backend/powershell');
const { runPcCheck, getLastPcCheck } = require('./src/backend/pcCheck');
const { lookupVbiosTool, downloadVbiosTool } = require('./src/backend/rebar');
const migration = require('./src/backend/migration');
const maintenance = require('./src/backend/maintenance');
const { initActionLog, logAction, readActionLog } = require('./src/backend/actionLog');
const { restartExplorer } = require('./src/backend/windowsAudit');
const { compareVersions } = require('./src/backend/semver');
const bios = require('./src/backend/bios');
const biosUpdate = require('./src/backend/biosUpdate');
const appUpdater = require('./src/backend/appUpdater');
const windowsMedia = require('./src/backend/windowsMedia');
const cleanup = require('./src/backend/cleanup');
const benchmark = require('./src/backend/benchmark');
const stability = require('./src/backend/stability');
const { encodeProfileCode, decodeProfileCode } = require('./src/backend/profileCode');
const QRCode = require('qrcode');
const { buildReportHtml } = require('./src/backend/report');
const autopilot = require('./src/backend/autopilot');
const os = require('os');
const { clipboard } = require('electron');

app.setAppUserModelId('studio.xhanni.xhannizer0');
app.setName('XHANNIZER0');

// Modo portátil: la versión Portable guarda su configuración junto al .exe (ideal para un USB).
// Los respaldos siguen en el PC, porque protegen a ese equipo.
if (process.env.PORTABLE_EXECUTABLE_DIR) {
  app.setPath('userData', path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'XHANNIZER0-datos'));
}
initActionLog(app.getPath('userData'));
benchmark.initBenchmark(app.getPath('userData'));
autopilot.initAutopilot(app.getPath('userData'));
Menu.setApplicationMenu(null);

// ---------- Errores inesperados: se registran (para el diagnóstico) y se avisa a la interfaz
const recentErrors = [];
function recordError(source, err) {
  const entry = {
    at: new Date().toISOString(),
    source,
    message: String(err?.message || err || 'Error desconocido').slice(0, 500),
    stack: String(err?.stack || '').split('\n').slice(0, 8).join('\n').slice(0, 2000),
  };
  recentErrors.unshift(entry);
  recentErrors.length = Math.min(recentErrors.length, 50);
  try {
    fs.appendFileSync(path.join(app.getPath('userData'), 'xhannizer0-errores.log'), `${JSON.stringify(entry)}\n`, 'utf8');
  } catch {
    // Sin disco disponible: queda solo en memoria
  }
  if (win && !win.isDestroyed() && source !== 'renderer') win.webContents.send('xh:app-error', { message: entry.message });
}
function readErrorLog() {
  try {
    return fs.readFileSync(path.join(app.getPath('userData'), 'xhannizer0-errores.log'), 'utf8')
      .trim().split('\n').slice(-200).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean).reverse();
  } catch {
    return recentErrors;
  }
}
// Fallos de WinGet durante una instalación: se guardan para diagnóstico sin abrir un
// aviso aparte (la interfaz ya muestra el resultado en la cola de instalación).
function recordWingetFailure(entry) {
  if (!entry || typeof entry !== 'object') return;
  const payload = {
    at: entry.at || new Date().toISOString(),
    source: 'winget',
    wingetId: entry.wingetId ? String(entry.wingetId).slice(0, 120) : null,
    code: entry.code != null && Number.isFinite(Number(entry.code)) ? Number(entry.code) : null,
    cancelled: Boolean(entry.cancelled),
    message: String(entry.output || 'WinGet no pudo instalar el paquete').slice(0, 500),
    stack: '',
  };
  recentErrors.unshift(payload);
  recentErrors.length = Math.min(recentErrors.length, 50);
  try {
    fs.appendFileSync(path.join(app.getPath('userData'), 'xhannizer0-errores.log'), `${JSON.stringify(payload)}\n`, 'utf8');
  } catch {
    // Sin disco disponible: queda solo en memoria
  }
}
process.on('uncaughtException', (err) => recordError('main', err));
process.on('unhandledRejection', (err) => recordError('main', err));

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

// Modo oscuro forzado para consistencia visual con el ecosistema Xhanni Studios
nativeTheme.themeSource = 'dark';

const STATE_FILE = () => path.join(app.getPath('userData'), 'ventana-xhannizer0.json');
function loadWindowState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE(), 'utf8'));
  } catch {
    return {};
  }
}
function saveWindowState(targetWin) {
  try {
    const bounds = targetWin.getNormalBounds();
    fs.writeFileSync(STATE_FILE(), JSON.stringify({ ...bounds, maximized: targetWin.isMaximized() }));
  } catch {
    // Sin importancia
  }
}

let win = null;
let installBusy = false;

// Las operaciones que modifican el sistema exigen un respaldo real en disco (no solo un ID).
function withVerifiedBackup(handler) {
  return async (_event, payload) => {
    const check = verifyBackup(payload?.backupId);
    if (!check.ok) return { ok: false, error: check.error, message: check.error };
    return handler(payload || {});
  };
}

function openExternalSafe(url) {
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
    return shell.openExternal(url);
  }
  return Promise.resolve();
}

function createWindow() {
  const state = loadWindowState();
  win = new BrowserWindow({
    width: state.width || 1360,
    height: state.height || 880,
    x: state.x,
    y: state.y,
    minWidth: 1020,
    minHeight: 660,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#f2f2f5', height: 40 },
    thickFrame: true,
    show: false,
    backgroundColor: '#00000000',
    backgroundMaterial: 'acrylic',
    title: 'XHANNIZER0 — Xhanni Studios',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });

  if (state.maximized) win.maximize();

  const contents = win.webContents;

  // Con titleBarStyle: 'hidden' + thickFrame: true, Windows 11 DWM ejecuta sus
  // animaciones nativas GPU a 240 Hz para abrir, minimizar, restaurar, maximizar y cerrar.
  win.once('ready-to-show', () => win.show());

  // Todo enlace externo se abre en el navegador del sistema
  contents.setWindowOpenHandler(({ url }) => {
    openExternalSafe(url);
    return { action: 'deny' };
  });
  const RENDERER_INDEX_HTML = path.join(__dirname, 'src', 'renderer', 'index.html');
  contents.on('will-navigate', (event, url) => {
    if (!isAllowedRendererNavigation(url, RENDERER_INDEX_HTML)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(String(url || ''))) openExternalSafe(url);
    }
  });

  // Atajos de teclado estándar de escritorio
  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = input.key.toLowerCase();
    if (input.control && key === 'w') {
      event.preventDefault();
      win.close();
    } else if ((input.control && key === 'r') || key === 'f5') {
      event.preventDefault();
      contents.reload();
    } else if (input.control && key === 'm') {
      event.preventDefault();
      win.minimize();
    }
  });

  // Menú contextual limpio (se traduce al idioma activo)
  contents.on('context-menu', (_event, params) => {
    const items = [];
    if (params.isEditable) {
      items.push(
        { role: 'cut', label: trText('Cortar') },
        { role: 'copy', label: trText('Copiar') },
        { role: 'paste', label: trText('Pegar') },
        { type: 'separator' },
        { role: 'selectAll', label: trText('Seleccionar todo') }
      );
    } else if (params.selectionText) {
      items.push({ role: 'copy', label: trText('Copiar') });
    }
    if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
  });

  const sendWindowState = (eventName = '') => {
    if (!win || win.isDestroyed()) return;
    contents.send('xh:window', {
      focused: win.isFocused(),
      maximized: win.isMaximized(),
      dark: true,
      event: eventName,
    });
  };

  ['focus', 'blur', 'maximize', 'unmaximize', 'restore'].forEach((ev) => win.on(ev, () => sendWindowState(ev)));
  contents.on('did-finish-load', () => sendWindowState('load'));
  win.on('close', () => saveWindowState(win));

  win.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));
}

// ---------- Controles de ventana (orden Windows) y tema claro/oscuro
ipcMain.on('xh:window', (event, action) => {
  const target = BrowserWindow.fromWebContents(event.sender);
  if (!target || target.isDestroyed()) return;
  if (action === 'close') target.close();
  else if (action === 'minimize') target.minimize();
  else if (action === 'zoom') {
    if (target.isMaximized()) target.unmaximize();
    else target.maximize();
  }
});

ipcMain.on('xh:set-theme', (_event, theme) => {
  nativeTheme.themeSource = theme === 'light' ? 'light' : 'dark';
  if (win && !win.isDestroyed()) {
    win.setTitleBarOverlay({ color: '#00000000', symbolColor: theme === 'light' ? '#1c1c1f' : '#f2f2f5', height: 40 });
  }
});

// ---------- Idioma de las ventanas de Windows (diálogos nativos)
// La interfaz avisa el idioma elegido; en inglés se traducen título, texto, botones y filtros.
const i18nDict = require('./src/renderer/js/i18n-en.js');
let uiLang = 'es';
ipcMain.on('xh:set-lang', (_event, lang) => { uiLang = lang === 'en' ? 'en' : 'es'; });

function trText(s) {
  if (uiLang !== 'en' || typeof s !== 'string' || !s) return s;
  const whole = i18nDict.translate(s);
  if (whole != null) return whole;
  return s.split('\n').map((line) => {
    const m = line.match(/^(\s*(?:[•\-–]\s*)?)(.*?)(\s*)$/);
    const tr = m && m[2] ? i18nDict.translate(m[2]) : null;
    return tr != null ? m[1] + tr + m[3] : line;
  }).join('\n');
}

// Traduce el texto entre etiquetas de un HTML ya armado (informe PDF)
function trHtml(html) {
  if (uiLang !== 'en' || typeof html !== 'string') return html;
  const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const translateBody = (part) => part.replace(/>([^<>]+)</g, (m, text) => {
    const core = text.trim();
    if (!core) return m;
    const tr = i18nDict.translate(unesc(core));
    return tr == null ? m : `>${text.replace(core, () => esc(tr))}<`;
  });
  // Los estilos (<style>) no se tocan
  const cut = html.lastIndexOf('</style>');
  const head = cut < 0 ? '' : html.slice(0, cut);
  const body = cut < 0 ? html : html.slice(cut);
  const title = head.replace(/<title>([^<]*)<\/title>/, (m, t) => `<title>${esc(i18nDict.translate(unesc(t)) || unesc(t))}</title>`);
  return title.replace('<html lang="es">', '<html lang="en">') + translateBody(body);
}

function trDialogOptions(opts) {
  if (uiLang !== 'en' || !opts || typeof opts !== 'object') return opts;
  const o = { ...opts };
  ['title', 'message', 'detail', 'checkboxLabel', 'buttonLabel'].forEach((k) => { if (o[k]) o[k] = trText(o[k]); });
  if (Array.isArray(o.buttons)) o.buttons = o.buttons.map(trText);
  if (Array.isArray(o.filters)) o.filters = o.filters.map((f) => ({ ...f, name: trText(f.name) }));
  return o;
}

['showMessageBox', 'showSaveDialog', 'showOpenDialog'].forEach((fn) => {
  const orig = dialog[fn].bind(dialog);
  dialog[fn] = (a, b) => (b === undefined ? orig(trDialogOptions(a)) : orig(a, trDialogOptions(b)));
});

// ---------- Configuración inicial (asistente de bienvenida)
// Lo que el usuario confirma o escribe a mano sobre su PC. Los drivers siempre usan la detección
// real del hardware; estos datos personalizan la app (resumen, recomendaciones y presets).
const SETUP_FILE = () => path.join(app.getPath('userData'), 'configuracion-inicial.json');
const SETUP_USES = ['gaming', 'dev', 'school', 'office', 'general'];
const cleanText = (v, max = 80) => String(v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);
ipcMain.handle('xh:setup-get', async () => {
  try {
    return JSON.parse(fs.readFileSync(SETUP_FILE(), 'utf8'));
  } catch {
    return { completed: false };
  }
});
ipcMain.handle('xh:setup-save', async (_event, payload) => {
  const p = payload || {};
  const ram = Number(p.pc?.ramGb);
  const data = {
    completed: true,
    mode: p.mode === 'manual' ? 'manual' : 'auto',
    pc: {
      windows: ['Windows 11', 'Windows 10'].includes(p.pc?.windows) ? p.pc.windows : 'Windows 11',
      cpu: cleanText(p.pc?.cpu),
      gpu: cleanText(p.pc?.gpu),
      ramGb: Number.isFinite(ram) && ram > 0 && ram <= 2048 ? Math.round(ram) : null,
    },
    use: SETUP_USES.includes(p.use) ? p.use : 'general',
    savedAt: new Date().toISOString(),
  };
  fs.mkdirSync(path.dirname(SETUP_FILE()), { recursive: true });
  fs.writeFileSync(SETUP_FILE(), JSON.stringify(data, null, 2), 'utf8');
  return { ok: true, ...data };
});

// ---------- Novedades después de actualizar
// Compara la versión que se abrió la última vez con la actual; si cambió, muestra las notas
// de esta versión (del CHANGELOG.md que va dentro de la app) una sola vez.
const VERSION_FILE = () => path.join(app.getPath('userData'), 'ultima-version.json');
function changelogFor(version) {
  try {
    // En inglés se usa CHANGELOG.en.md si tiene esta versión; si no, las notas en español
    const enFile = path.join(__dirname, 'CHANGELOG.en.md');
    const enText = uiLang === 'en' && fs.existsSync(enFile) ? fs.readFileSync(enFile, 'utf8') : '';
    const text = enText.includes(`## ${version}`) ? enText : fs.readFileSync(path.join(__dirname, 'CHANGELOG.md'), 'utf8');
    const start = text.indexOf(`## ${version}`);
    if (start < 0) return [];
    const next = text.indexOf('\n## ', start + 3);
    return text
      .slice(start, next < 0 ? undefined : next)
      .split(/\r?\n/)
      .filter((l) => /^- /.test(l))
      .map((l) => l.slice(2).replace(/\*\*/g, '').replace(/`/g, '').trim())
      .slice(0, 12);
  } catch {
    return [];
  }
}
ipcMain.handle('xh:whats-new', async () => {
  const current = app.getVersion();
  let previous = null;
  try {
    previous = JSON.parse(fs.readFileSync(VERSION_FILE(), 'utf8')).version || null;
  } catch {
    previous = null;
  }
  try {
    fs.mkdirSync(path.dirname(VERSION_FILE()), { recursive: true });
    fs.writeFileSync(VERSION_FILE(), JSON.stringify({ version: current }), 'utf8');
  } catch {
    // Sin escritura: se volvería a mostrar, no es grave
  }
  // Instalación nueva (sin versión previa) o misma versión: no hay novedades que mostrar
  if (!previous || previous === current) return { show: false, version: current };
  return { show: true, version: current, previous, notes: changelogFor(current) };
});

// ---------- Hardware y Drivers
ipcMain.handle('xh:scan-hardware', async () => {
  const scan = await detectHardwareAndDrivers();
  try {
    await applyBiosLookup(scan);
  } catch {
    // Sin conexión o web del fabricante caída: la tarjeta queda con el enlace a su web.
  }
  return scan;
});

// Versiones en vivo: pregunta a Windows Update qué driver más nuevo existe para cada componente
// del último escaneo. Solo consulta (sin admin, sin instalar) y actualiza el escaneo guardado.
let liveCheckBusy = null;
ipcMain.handle('xh:drivers-live-check', async () => {
  const scan = getLastHardwareScan();
  if (!scan) return { ok: false, error: 'Primero escanea el hardware.' };
  if (!liveCheckBusy) {
    liveCheckBusy = (async () => {
      const targets = scan.drivers
        .filter((d) => d.category !== 'motherboard' && (d.pnpInstanceIds?.length || d.pnpScope))
        .map((d) => ({ id: d.id, instanceIds: d.pnpInstanceIds || [], scope: d.pnpScope || null }));
      const res = await checkDriverUpdates(targets);
      for (const d of scan.drivers) {
        if (d.category === 'motherboard') continue;
        if (!res.ok) {
          d.liveCheck = 'error';
          d.targetLabel = 'Sin respuesta de Windows Update';
          continue;
        }
        const found = res.byId[d.id] || [];
        d.liveCheck = 'done';
        if (found.length) {
          const best = found[0];
          const ver = best.version ? (d.vendor === 'NVIDIA' ? formatNvidiaVersion(best.version) : best.version) : null;
          d.needsUpdate = true;
          d.latestVersion = ver || best.title;
          d.latestDate = best.date;
          d.latestTitle = best.title;
          d.targetLabel = null;
          if (d.status === 'ok') d.status = 'available';
        } else {
          d.needsUpdate = false;
          d.latestVersion = null;
          d.targetLabel = 'Al día en Windows Update';
        }
      }
      // GPU NVIDIA: Windows Update recibe los drivers Game Ready semanas tarde, así que se
      // compara contra el servicio oficial de NVIDIA (el mismo que usa NVIDIA App).
      for (const d of scan.drivers) {
        if (d.vendor !== 'NVIDIA' || d.category !== 'gpu') continue;
        const devId = nvidiaDeviceId(d.pnpInstanceIds);
        const latest = devId ? await checkNvidiaLatest(devId, fetchJson) : null;
        if (!latest) continue; // sin respuesta de NVIDIA: queda lo que dijo Windows Update
        d.liveCheck = 'done';
        if (isNewerNvidiaVersion(latest.version, d.installedVersionDisplay)) {
          d.needsUpdate = true;
          d.latestVersion = latest.version;
          d.latestDate = latest.date;
          d.latestTitle = latest.title;
          d.updateSource = 'nvidia';
          d.targetLabel = null;
          if (d.status === 'ok') d.status = 'available';
        } else if (!d.needsUpdate) {
          d.targetLabel = `Al día con NVIDIA (${latest.version})`;
        }
      }
      scan.updatesCount = scan.drivers.filter((d) => d.needsUpdate).length;
      return { ok: res.ok, drivers: scan.drivers, updatesCount: scan.updatesCount };
    })().finally(() => {
      liveCheckBusy = null;
    });
  }
  return liveCheckBusy;
});

// Última BIOS publicada por el fabricante para la placa detectada (se guarda aquí: la interfaz
// nunca envía URLs ni huellas de descarga).
let lastBiosLookup = null;
async function applyBiosLookup(scan) {
  const board = scan?.drivers?.find((d) => d.category === 'motherboard');
  if (!board) return;
  // Portátiles y PCs de marca: la BIOS la entrega el fabricante del equipo con su propia app
  if (board.oem) {
    lastBiosLookup = null;
    board.bios = { supported: false, latestVersion: null, isNewer: false, canPrepareUsb: false, supportUrl: board.oem.url, flashTool: board.oem.app, error: null };
    return;
  }
  const info = motherboardInfo();
  const look = await biosUpdate.lookupLatestBios({ ...info, biosVersion: board.installedVersion });
  const { boardCode } = biosUpdate.parseMsiProduct(info.product);
  lastBiosLookup = { ...look, boardCode };
  const inst = biosUpdate.parseMsiVersion(board.installedVersion);
  if (look.supported && boardCode && inst) {
    board.installedVersionDisplay = `BIOS ${board.installedVersion} (${boardCode}v${inst.major}${inst.rev}${inst.minor || ''})`;
  }
  if (look.supportUrl) board.officialUrl = board.safeUrl = look.supportUrl;
  board.bios = {
    supported: look.supported,
    latestVersion: look.latest?.version || null,
    latestDate: look.latest?.date || null,
    isNewer: Boolean(look.isNewer),
    canPrepareUsb: Boolean(look.isNewer && look.latest?.sha256 && boardCode),
    supportUrl: look.supportUrl,
    flashTool: look.flashTool,
    error: look.error || null,
  };
  if (!look.supported && look.supportUrl) {
    board.targetLabel = 'Revisa la última en «Web de la placa»';
    board.advisory = {
      level: 'info',
      title: 'Cómo actualizar la BIOS de forma segura',
      summary: `Descarga la BIOS de tu modelo exacto desde «Web de la placa», cópiala a una USB en FAT32 e instálala con ${look.flashTool} desde la BIOS. No la actualices desde Windows.`,
      recommendation: 'bios-usb',
    };
    return;
  }
  if (!look.latest) return;
  board.latestVersion = look.latest.version;
  board.targetLabel = look.isNewer
    ? `${look.latest.version}${look.latest.date ? ` (${look.latest.date})` : ''}`
    : `${look.latest.version} · al día`;
  board.status = look.isNewer ? 'available' : 'ok';
  board.advisory = look.isNewer
    ? {
        level: 'info',
        title: `BIOS nueva disponible: ${look.latest.version}`,
        summary: `${look.latest.notes.join(' · ')}${look.latest.notes.length ? '. ' : ''}La BIOS no se actualiza desde Windows: XHANNIZER0 copia el archivo oficial verificado a una USB y tú la instalas con ${look.flashTool} desde la BIOS.`,
        recommendation: 'bios-usb',
      }
    : null;
}

// ---------- Chequeo de PC armado (BIOS, RAM, PCIe, Secure Boot, dispositivos sin driver)
ipcMain.handle('xh:pc-check', async () => runPcCheck());

// Busca e instala vía Windows Update el driver de un dispositivo con problemas del último chequeo
ipcMain.handle('xh:install-device-driver', withVerifiedBackup(async (payload) => {
  if (installBusy) return { ok: false, error: 'Ya hay una cola de instalación en curso.' };
  const device = getLastPcCheck()?.devices?.find((d) => d.instanceId === payload.instanceId);
  if (!device) return { ok: false, error: 'Dispositivo no encontrado: vuelve a ejecutar el chequeo.' };
  installBusy = true;
  const emit = (update) => {
    if (win && !win.isDestroyed()) win.webContents.send('xh:install-progress', update);
  };
  try {
    const results = await runBatchInstall([{
      id: `dev-${Buffer.from(device.instanceId).toString('hex').slice(0, 24)}`,
      type: 'driver',
      name: `Driver: ${device.name}`,
      driverBranch: 'safe',
      pnpTarget: { instanceIds: [device.instanceId] },
    }], emit);
    return { ok: Boolean(results[0]?.ok), results };
  } finally {
    installBusy = false;
  }
}));

const allowedExeRegistry = createAllowedExeRegistry();
const allowedMigrationWingetIds = new Set();

function confirmDialog(options) {
  return confirmOrFailClosed(win, dialog.showMessageBox.bind(dialog), options);
}

// ---------- Catálogo de software (con detección real de apps instaladas en Windows)
ipcMain.handle('xh:get-catalog', async () => {
  const [items, winget] = await Promise.all([getCatalogWithStatusAsync(), hasWinget()]);
  for (const item of items) {
    if (item.installedPath) allowedExeRegistry.add(item.installedPath);
  }
  const installedCount = items.filter((i) => i.installed).length;
  return { items, wingetAvailable: winget, installedCount };
});

// ---------- Emuladores (GitHub Releases)
ipcMain.handle('xh:get-emulators', async () => {
  return { items: getEmulatorsCatalog() };
});

ipcMain.handle('xh:check-emulator-release', async (_event, repo) => {
  if (!repo || !/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(String(repo))) return { ok: false };
  return resolveGithubLatestRelease(String(repo));
});

// ---------- Instalación individual o por lote
ipcMain.handle('xh:install-batch', async (_event, payload) => {
  if (installBusy) {
    return { ok: false, error: 'Ya hay una cola de instalación en curso.' };
  }
  // Los drivers toman su Hardware ID y paquete WinGet del último escaneo del proceso principal, nunca de la interfaz
  const scan = getLastHardwareScan();
  const tasks = (Array.isArray(payload?.tasks) ? payload.tasks : []).map((t) => {
    const { pnpTarget: _ignored, ...rest } = t || {};
    if (rest.type !== 'driver') return rest;
    const drv = scan?.drivers?.find((d) => d.id === rest.id);
    return {
      ...rest,
      wingetId: drv?.wingetId || null,
      pnpTarget: drv ? { instanceIds: drv.pnpInstanceIds || [], scope: drv.pnpScope || null } : {},
    };
  });
  const hasDrivers = tasks.some((t) => t.type === 'driver');
  if (hasDrivers) {
    const check = verifyBackup(payload?.backupId);
    if (!check.ok) {
      return {
        ok: false,
        error: `Por seguridad, se requiere una copia de seguridad vigente antes de instalar drivers. ${check.error}`,
      };
    }
  }
  const wingetTasks = tasks.filter((t) => t.type === 'winget');
  if (wingetTasks.length) {
    const unauthorized = wingetTasks.find((t) => !allowedMigrationWingetIds.has(String(t.wingetId || '').toLowerCase()));
    if (unauthorized) {
      return {
        ok: false,
        error: 'Solo se permiten paquetes WinGet externos provenientes de un archivo de migración abierto en esta sesión.',
      };
    }
    const listPreview = wingetTasks.slice(0, 8).map((t) => `• ${t.name || t.wingetId} (${t.wingetId})`).join('\n');
    const extra = wingetTasks.length > 8 ? `\n• …y ${wingetTasks.length - 8} más` : '';
    const ask = await confirmDialog({
      type: 'question',
      buttons: ['Instalar paquetes', 'Cancelar'],
      defaultId: 1,
      cancelId: 1,
      title: 'Instalar paquetes de migración — XHANNIZER0',
      message: `¿Instalar ${wingetTasks.length} paquete(s) externo(s) vía WinGet?`,
      detail: `${listPreview}${extra}\n\nSe instalarán usando WinGet oficial desde el archivo de migración que abriste.`,
    });
    if (!ask.confirmed) return { ok: false, canceled: true };
  }
  installBusy = true;
  const emit = (update) => {
    if (update?.installedPath) allowedExeRegistry.add(update.installedPath);
    if (win && !win.isDestroyed()) win.webContents.send('xh:install-progress', update);
  };
  try {
    const results = await runBatchInstall(tasks, emit, { logInstallFailure: recordWingetFailure });
    logAction('install', { items: tasks.map((t, i) => ({ id: t.id, name: t.name, type: t.type, ok: Boolean(results[i]?.ok) })) });
    return { ok: results.every((r) => r?.ok !== false), results };
  } finally {
    installBusy = false;
  }
});

// ---------- Abrir app instalada / URL oficial / Carpeta local
ipcMain.handle('xh:open-app', async (_event, exePath) => {
  if (!exePath || typeof exePath !== 'string') return { ok: false };
  const resolved = path.resolve(exePath);
  if (!LOCAL_DRIVE_PATH_RE.test(resolved) || !/\.exe$/i.test(resolved)) {
    return { ok: false, error: 'Ruta de aplicación no permitida.' };
  }
  // Sincroniza ejecutables de companion apps detectados en el último escaneo de hardware
  for (const drv of getLastHardwareScan()?.drivers || []) {
    if (drv?.companionApp?.exePath) allowedExeRegistry.add(drv.companionApp.exePath);
  }
  if (!allowedExeRegistry.has(resolved)) {
    return { ok: false, error: 'Solo se pueden abrir aplicaciones verificadas del catálogo o hardware detectado.' };
  }
  try {
    if (!fs.statSync(resolved).isFile()) return { ok: false, error: 'Archivo no encontrado.' };
  } catch {
    return { ok: false, error: 'Archivo no encontrado.' };
  }
  const err = await shell.openPath(resolved);
  return { ok: !err, error: err || null };
});

ipcMain.handle('xh:open-external', async (_event, url) => {
  await openExternalSafe(url);
  return { ok: true };
});

ipcMain.handle('xh:open-path', async (_event, localPath) => {
  const isDefaultBackup = !localPath;
  const target = isDefaultBackup ? BACKUP_ROOT : (typeof localPath === 'string' ? path.resolve(localPath) : '');
  if (!LOCAL_DRIVE_PATH_RE.test(target)) return { ok: false, error: 'Ruta no permitida.' };
  if (isDefaultBackup) {
    try {
      fs.mkdirSync(target, { recursive: true });
    } catch {
      // Ignorar
    }
  }
  let stat;
  try {
    stat = fs.statSync(target);
  } catch {
    return { ok: false, error: 'Ruta no encontrada.' };
  }
  // Permite abrir carpetas locales o informes/imágenes generadas (.pdf / .png), nunca ejecutables
  if (!stat.isDirectory() && !(stat.isFile() && /\.(pdf|png)$/i.test(target))) {
    return { ok: false, error: 'Tipo de archivo no permitido.' };
  }
  const err = await shell.openPath(target);
  return { ok: !err, error: err || null };
});

ipcMain.handle('xh:pick-folder', async () => {
  if (!win || win.isDestroyed()) return { canceled: true };
  const res = await dialog.showOpenDialog(win, {
    title: 'Seleccionar carpeta de destino — XHANNIZER0',
    properties: ['openDirectory', 'createDirectory'],
  });
  return { canceled: res.canceled, path: res.filePaths?.[0] || null };
});

// ---------- Copia de seguridad obligatoria y organización de discos/carpetas
ipcMain.handle('xh:create-backup', async (_event, options) => {
  const onProgress = (prog) => {
    if (win && !win.isDestroyed()) win.webContents.send('xh:backup-progress', prog);
  };
  return createSafetyBackup({ ...(options || {}), onProgress });
});

ipcMain.handle('xh:list-backups', async () => {
  const backups = listBackups();
  const now = Date.now();
  const recentBackup = backups.find((b) => {
    const t = Date.parse(b.createdAt || '');
    return !Number.isNaN(t) && now - t <= 24 * 60 * 60 * 1000;
  }) || null;
  return { backupRoot: BACKUP_ROOT, backups, recentBackup };
});

ipcMain.handle('xh:scan-disks', async () => {
  return scanDisksAndFolders();
});

ipcMain.handle('xh:run-disk-action', withVerifiedBackup((payload) =>
  withUndo(payload.backupId, 'disk', payload, () => executeDiskOrFolderAction(payload))
));

// ---------- Microsoft Store (búsqueda y ficha nativa)
ipcMain.handle('xh:store-featured', async () => {
  return { items: getFeaturedStoreApps() };
});

ipcMain.handle('xh:store-search', async (_event, query) => {
  return searchMicrosoftStore(query);
});

ipcMain.handle('xh:store-open', async (_event, storeId) => {
  if (!storeId || !/^[A-Z0-9]{8,20}$/i.test(String(storeId))) return { ok: false };
  await shell.openExternal(`ms-windows-store://pdp/?productid=${encodeURIComponent(String(storeId))}`);
  return { ok: true };
});

// ---------- Presets profesionales por niveles adaptados al hardware real
ipcMain.handle('xh:get-presets', async (_event, system) => {
  const board = motherboardInfo();
  const sys = {
    ...(system || getLastHardwareScan()?.system || {}),
    motherboardVendor: board.manufacturer,
    motherboardModel: board.product,
  };
  return { presets: buildHardwarePresets(sys) };
});

ipcMain.handle('xh:apply-preset-opt', withVerifiedBackup(async (payload) => {
  const board = motherboardInfo();
  const enriched = {
    ...payload,
    system: {
      ...(payload.system || getLastHardwareScan()?.system || {}),
      motherboardVendor: board.manufacturer,
      motherboardModel: board.product,
    },
  };
  if (enriched.disableVbs && enriched.tierId === 'gaming-competitive') {
    const ask = await confirmDialog({
      type: 'warning',
      buttons: ['Sí, entiendo el riesgo y continuar', 'Cancelar'],
      defaultId: 1,
      cancelId: 1,
      title: 'Confirmar desactivación de VBS / Integridad de memoria — XHANNIZER0',
      message: '¿Seguro que deseas desactivar Integridad de memoria (VBS / HVCI)?',
      detail:
        'Trade-off de seguridad: desactivar VBS puede dar entre 3 % y 8 % extra de FPS en algunos juegos, pero reduce el aislamiento de seguridad del núcleo de Windows frente a controladores o malware avanzados.\n\nSolo recomendado en un PC dedicado exclusivamente a jugar. Se creará primero un Punto de Restauración real de Windows y podrás revertirlo con «Deshacer».',
    });
    if (!ask.confirmed) {
      return { ok: false, cancelled: true, error: 'Operación cancelada por el usuario.' };
    }
  }
  return withUndo(enriched.backupId, 'preset', enriched, () => applyPresetOptimizations(enriched));
}));

// ---------- Auditoría de Configuraciones de Windows
ipcMain.handle('xh:scan-windows-audit', async (_event, system) => {
  const board = motherboardInfo();
  return scanWindowsSettings({
    ...(system || getLastHardwareScan()?.system || {}),
    motherboardVendor: board.manufacturer,
    motherboardModel: board.product,
  });
});

ipcMain.handle('xh:apply-windows-setting', withVerifiedBackup(async (payload) => {
  const id = String(payload?.settingId || '');
  const isLaptop = getLastHardwareScan()?.system?.formFactor === 'laptop' || payload?.formFactor === 'laptop';
  const warn = getWindowsSettingWarning(id, isLaptop);
  if (warn) {
    const ask = await confirmDialog({
      type: 'warning',
      buttons: ['Aplicar de todos modos', 'Cancelar'],
      defaultId: 1,
      cancelId: 1,
      title: warn.title,
      message: warn.message,
      detail: warn.detail,
    });
    if (!ask.confirmed) return { ok: false, canceled: true };
  }
  return withUndo(payload.backupId, 'windows-setting', payload, () => applyWindowsSetting(payload));
}));

// ---------- Gestor de Inicio de Windows (Startup Manager)
ipcMain.handle('xh:list-startup', async () => {
  return listStartupApps();
});

ipcMain.handle('xh:toggle-startup', withVerifiedBackup((payload) =>
  withUndo(payload.backupId, 'startup', payload, () => toggleStartupApp(payload))
));

// ---------- Bloatware, Actualizador Global WinGet y Red/DNS
ipcMain.handle('xh:scan-bloatware', async () => scanBloatware());
ipcMain.handle('xh:remove-bloatware', withVerifiedBackup((payload) =>
  withUndo(payload.backupId, 'bloatware', payload, () => removeBloatware(payload))
));
ipcMain.handle('xh:scan-upgrades', async () => scanWingetUpgrades());
ipcMain.handle('xh:run-upgrade', async (_event, payload) => runWingetUpgrade(payload || {}));
let uninstallBusy = false;
ipcMain.handle('xh:uninstall-app', async (_event, payload) => {
  if (uninstallBusy) return { ok: false, error: 'Ya hay una desinstalación en curso.' };
  const item = getCatalogItem(String(payload?.id || ''));
  if (!item || !item.wingetId) return { ok: false, error: 'Este programa no admite desinstalación automática por WinGet.' };
  const ask = await confirmDialog({
    type: 'warning',
    buttons: ['Desinstalar', 'Cancelar'],
    defaultId: 1,
    cancelId: 1,
    title: 'Desinstalar programa — XHANNIZER0',
    message: `¿Desinstalar ${item.name}?`,
    detail: `Se ejecutará la desinstalación oficial vía WinGet (${item.wingetId}). Cierra el programa antes si está abierto.`,
  });
  if (!ask.confirmed) return { ok: false, canceled: true };
  uninstallBusy = true;
  try {
    const res = await uninstallWingetApp({ wingetId: item.wingetId, name: item.name });
    logAction('uninstall', { id: item.id, name: item.name, wingetId: item.wingetId, ok: res.ok });
    return res;
  } finally {
    uninstallBusy = false;
  }
});

// ---------- Mis perfiles guardados en la app (sin archivos sueltos)
const SAVED_PROFILES_FILE = () => path.join(app.getPath('userData'), 'mis-perfiles.json');
const PROFILE_ID_RE = /^[a-z0-9][a-z0-9._+-]{0,79}$/i;
function readSavedProfiles() {
  try {
    const raw = JSON.parse(fs.readFileSync(SAVED_PROFILES_FILE(), 'utf8'));
    return Array.isArray(raw) ? raw.slice(0, 30) : [];
  } catch {
    return [];
  }
}
function writeSavedProfiles(list) {
  fs.mkdirSync(path.dirname(SAVED_PROFILES_FILE()), { recursive: true });
  fs.writeFileSync(SAVED_PROFILES_FILE(), JSON.stringify(list.slice(0, 30), null, 2), 'utf8');
}
ipcMain.handle('xh:profiles-list', async () => ({ ok: true, items: readSavedProfiles() }));
ipcMain.handle('xh:profiles-save', async (_event, payload) => {
  const name = cleanText(payload?.name, 60);
  if (!name) return { ok: false, error: 'Escribe un nombre para el perfil.' };
  const appIds = Array.from(new Set((Array.isArray(payload?.appIds) ? payload.appIds : []).map(String).filter((s) => PROFILE_ID_RE.test(s)))).slice(0, 200);
  const settingIds = Array.from(new Set((Array.isArray(payload?.settingIds) ? payload.settingIds : []).map(String).filter((s) => PROFILE_ID_RE.test(s)))).slice(0, 80);
  if (!appIds.length && !settingIds.length) {
    return { ok: false, error: 'Selecciona al menos un programa o aplica ajustes antes de guardar.' };
  }
  const list = readSavedProfiles();
  const id = `prof-${Date.now().toString(36)}`;
  const entry = { id, name, appIds, settingIds, createdAt: new Date().toISOString() };
  const next = [entry, ...list.filter((p) => p.name.toLowerCase() !== name.toLowerCase())].slice(0, 30);
  writeSavedProfiles(next);
  return { ok: true, profile: entry, items: next };
});
ipcMain.handle('xh:profiles-delete', async (_event, profileId) => {
  const id = String(profileId || '');
  const list = readSavedProfiles();
  const next = list.filter((p) => p.id !== id);
  writeSavedProfiles(next);
  return { ok: true, items: next };
});
ipcMain.handle('xh:scan-network', async () => scanNetworkAndDns());
ipcMain.handle('xh:benchmark-dns', async () => benchmarkDnsServers());
ipcMain.handle('xh:apply-network', withVerifiedBackup((payload) =>
  withUndo(payload.backupId, 'network', payload, () => applyNetworkAction(payload))
));

// ---------- Monitor en vivo liviano + Notificaciones nativas de Windows
ipcMain.handle('xh:live-metrics', async () => getLiveSystemMetrics());
ipcMain.handle('xh:notify', async (_event, payload) => {
  try {
    if (!Notification || !Notification.isSupported()) return { ok: false };
    // Solo mostrar notificación nativa si la ventana está minimizada o en segundo plano
    if (win && !win.isDestroyed() && win.isFocused() && !win.isMinimized()) {
      return { ok: true, skipped: true };
    }
    const title = cleanText(payload?.title || 'XHANNIZER0', 80) || 'XHANNIZER0';
    const body = cleanText(payload?.body || '', 220);
    if (!body) return { ok: false };
    const n = new Notification({
      title,
      body,
      icon: path.join(__dirname, 'assets', 'icon.ico'),
      silent: false,
    });
    n.on('click', () => {
      if (win && !win.isDestroyed()) {
        if (win.isMinimized()) win.restore();
        win.focus();
      }
    });
    n.show();
    return { ok: true };
  } catch {
    return { ok: false };
  }
});

// ---------- Exportar / Importar Perfil XHANNIZER0 (.json)
ipcMain.handle('xh:export-profile', async (_event, profileData) => {
  if (!win || win.isDestroyed()) return { canceled: true };
  const res = await dialog.showSaveDialog(win, {
    title: 'Exportar perfil XHANNIZER0',
    defaultPath: 'XHANNIZER0-perfil.json',
    filters: [{ name: 'Perfil XHANNIZER0 (JSON)', extensions: ['json'] }],
  });
  if (res.canceled || !res.filePath) return { canceled: true };
  fs.writeFileSync(res.filePath, JSON.stringify({ ...(profileData || {}), version: app.getVersion() }, null, 2), 'utf8');
  return { ok: true, path: res.filePath };
});

ipcMain.handle('xh:import-profile', async () => {
  if (!win || win.isDestroyed()) return { canceled: true };
  const res = await dialog.showOpenDialog(win, {
    title: 'Importar perfil XHANNIZER0',
    filters: [{ name: 'Perfil XHANNIZER0 (JSON)', extensions: ['json'] }],
    properties: ['openFile'],
  });
  if (res.canceled || !res.filePaths?.[0]) return { canceled: true };
  try {
    const raw = fs.readFileSync(res.filePaths[0], 'utf8');
    const data = JSON.parse(raw);
    return { ok: true, path: res.filePaths[0], data };
  } catch (err) {
    return { ok: false, error: `Archivo JSON inválido: ${err.message}` };
  }
});

// ---------- Auto-actualizador vía GitHub Releases (Xanssj/XHANNIZER0)
ipcMain.handle('xh:check-app-update', async () => checkLatestRelease());

// Actualización automática: descarga en segundo plano y se instala al reiniciar (ver appUpdater.js)
ipcMain.handle('xh:update-state', async () => appUpdater.getState());
ipcMain.handle('xh:update-check', async () => appUpdater.checkNow(checkLatestRelease));
ipcMain.handle('xh:update-install', async () => {
  logAction('update', { label: `Actualización a v${appUpdater.getState().version || '?'}` });
  return appUpdater.installNow();
});

function checkLatestRelease() {
  const currentVersion = app.getVersion();
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const req = https.get(
      'https://api.github.com/repos/Xanssj/XHANNIZER0/releases/latest',
      { headers: { 'User-Agent': `XHANNIZER0/${currentVersion} (Xhanni Studios)`, Accept: 'application/vnd.github+json' }, timeout: 5000 },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          finish({ ok: false, currentVersion, hasUpdate: false });
          return;
        }
        let raw = '';
        res.on('error', () => finish({ ok: false, currentVersion, hasUpdate: false }));
        res.on('data', (c) => {
          if (settled) return;
          raw += c;
          if (raw.length > 512 * 1024) {
            req.destroy();
            finish({ ok: false, currentVersion, hasUpdate: false });
          }
        });
        res.on('end', () => {
          if (settled) return;
          try {
            const data = JSON.parse(raw);
            const latestTag = String(data.tag_name || '').replace(/^v/i, '');
            const hasUpdate = Boolean(latestTag && compareVersions(latestTag, currentVersion) > 0);
            const safeUrl = typeof data.html_url === 'string' && data.html_url.startsWith('https://github.com/Xanssj/XHANNIZER0/')
              ? data.html_url
              : 'https://github.com/Xanssj/XHANNIZER0/releases';
            finish({
              ok: true,
              currentVersion,
              latestVersion: latestTag || currentVersion,
              hasUpdate,
              url: safeUrl,
            });
          } catch {
            finish({ ok: false, currentVersion, hasUpdate: false });
          }
        });
      }
    );
    req.on('error', () => finish({ ok: false, currentVersion, hasUpdate: false }));
    req.on('timeout', () => { req.destroy(); finish({ ok: false, currentVersion, hasUpdate: false }); });
  });
}

// ---------- Eliminar un respaldo antiguo (estrictamente limitado a BACKUP_ROOT)
ipcMain.handle('xh:delete-backup', async (_event, backupId) => {
  if (!isSafeBackupId(String(backupId || ''))) {
    return { ok: false, error: 'ID de respaldo inválido.' };
  }
  const target = path.resolve(BACKUP_ROOT, String(backupId));
  const rootResolved = path.resolve(BACKUP_ROOT);
  if (!target.startsWith(rootResolved + path.sep)) {
    return { ok: false, error: 'Ruta de respaldo no autorizada.' };
  }
  const pendingUndo = pendingEntries(String(backupId)).length;
  if (pendingUndo > 0) {
    const ask = await confirmDialog({
      type: 'warning',
      buttons: ['Eliminar de todos modos', 'Cancelar'],
      defaultId: 1,
      cancelId: 1,
      title: 'Eliminar respaldo — XHANNIZER0',
      message: `Este respaldo tiene ${pendingUndo} cambio(s) que todavía se pueden deshacer.`,
      detail: 'Si lo eliminas, ya no podrás revertir esos cambios desde XHANNIZER0.',
    });
    if (!ask.confirmed) return { ok: false, canceled: true };
  }
  try {
    fs.rmSync(target, { recursive: true, force: true });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// ---------- Deshacer los cambios registrados en un respaldo (restauración real)
let restoreBusy = false;
ipcMain.handle('xh:restore-backup', async (_event, backupId) => {
  if (!isSafeBackupId(String(backupId || ''))) {
    return { ok: false, error: 'ID de respaldo inválido.' };
  }
  if (restoreBusy) return { ok: false, error: 'Ya hay una restauración en curso.' };
  const pending = pendingEntries(String(backupId));
  if (!pending.length) return { ok: false, error: 'Este respaldo no tiene cambios pendientes por deshacer.' };

  // La confirmación vive en el proceso principal: el renderer no puede saltársela
  const shown = pending.slice(-12).reverse().map((e) => `• ${e.label}`);
  if (pending.length > 12) shown.push(`• …y ${pending.length - 12} más`);
  const ask = await confirmDialog({
    type: 'question',
    buttons: ['Deshacer cambios', 'Cancelar'],
    defaultId: 1,
    cancelId: 1,
    title: 'Deshacer cambios — XHANNIZER0',
    message: `¿Deshacer ${pending.length} cambio(s) hechos con este respaldo?`,
    detail: `${shown.join('\n')}\n\nSe revierten del más reciente al más antiguo. Algunos pasos pueden pedir permisos de administrador.`,
  });
  if (!ask.confirmed) return { ok: false, canceled: true };

  restoreBusy = true;
  try {
    const res = await restoreBackup(String(backupId));
    for (const family of res.storeFamilies || []) {
      if (/^[A-Za-z0-9._-]+_[a-z0-9]{13}$/.test(family)) {
        await shell.openExternal(`ms-windows-store://pdp/?PFN=${encodeURIComponent(family)}`);
      }
    }
    return res;
  } finally {
    restoreBusy = false;
  }
});

ipcMain.handle('xh:restore-backup-entry', async (_event, payload) => {
  const backupId = String(payload?.backupId || '');
  const seq = Number(payload?.seq);
  if (!isSafeBackupId(backupId)) {
    return { ok: false, error: 'ID de respaldo inválido.' };
  }
  if (!Number.isInteger(seq) || seq <= 0) {
    return { ok: false, error: 'Entrada de respaldo inválida.' };
  }
  if (restoreBusy) return { ok: false, error: 'Ya hay una restauración en curso.' };
  const entry = pendingEntries(backupId).find((e) => e.seq === seq);
  if (!entry) return { ok: false, error: 'No se encontró ese ajuste pendiente en el respaldo.' };

  const ask = await confirmDialog({
    type: 'question',
    buttons: ['Deshacer este', 'Cancelar'],
    defaultId: 1,
    cancelId: 1,
    title: 'Deshacer un ajuste — XHANNIZER0',
    message: `¿Deshacer solo «${entry.label}»?`,
    detail: `• ${entry.label}\n\nLos demás cambios de este respaldo se mantendrán activos. Algunos ajustes pueden pedir permisos de administrador.`,
  });
  if (!ask.confirmed) return { ok: false, canceled: true };

  restoreBusy = true;
  try {
    const res = await restoreBackupEntry(backupId, seq);
    for (const family of res.storeFamilies || []) {
      if (/^[A-Za-z0-9._-]+_[a-z0-9]{13}$/.test(family)) {
        await shell.openExternal(`ms-windows-store://pdp/?PFN=${encodeURIComponent(family)}`);
      }
    }
    return res;
  } finally {
    restoreBusy = false;
  }
});

// ---------- Mantenimiento: reparar Windows, actualizaciones programadas y diagnóstico
let repairBusy = false;
ipcMain.handle('xh:run-repair', async (_event, kind) => {
  const repair = maintenance.REPAIRS[kind];
  if (!repair) return { ok: false, error: 'Reparación desconocida.' };
  if (repairBusy) return { ok: false, error: 'Ya hay una reparación en curso.' };
  const ask = await confirmDialog({
    type: 'question',
    buttons: ['Iniciar', 'Cancelar'],
    defaultId: 0,
    cancelId: 1,
    title: `${repair.label} — XHANNIZER0`,
    message: `¿Ejecutar ${repair.label}?`,
    detail: kind === 'wu-reset'
      ? 'Detiene los servicios de Windows Update y renombra sus carpetas de caché (se conserva una copia .old). Pide permisos de administrador.'
      : `Puede tardar hasta ${repair.timeoutMin} minutos y pide permisos de administrador. No apagues el PC mientras se ejecuta.`,
  });
  if (!ask.confirmed) return { ok: false, canceled: true };
  repairBusy = true;
  try {
    const res = await maintenance.runRepair(kind);
    logAction('repair', { kind, ok: res.ok });
    return res;
  } finally {
    repairBusy = false;
  }
});

ipcMain.handle('xh:get-scheduled-update', async () => maintenance.getScheduledUpdate());
ipcMain.handle('xh:set-scheduled-update', async (_event, payload) => {
  const res = await maintenance.setScheduledUpdate(payload || {});
  logAction('scheduled-update', { enabled: Boolean(payload?.enabled), day: payload?.day, time: payload?.time, ok: res.ok });
  return res;
});

ipcMain.handle('xh:get-action-log', async () => ({ items: readActionLog(150) }));

ipcMain.handle('xh:app-info', async () => ({
  ok: true,
  version: app.getVersion(),
  electron: process.versions.electron,
  portable: Boolean(process.env.PORTABLE_EXECUTABLE_DIR),
  packaged: app.isPackaged,
  isAdmin: await isRunningAsAdmin(),
}));

ipcMain.handle('xh:get-admin-state', async () => ({
  ok: true,
  isAdmin: await isRunningAsAdmin(),
}));

ipcMain.handle('xh:relaunch-as-admin', async () => {
  if (await isRunningAsAdmin()) {
    return { ok: true, alreadyAdmin: true };
  }
  const launchArgs = app.isPackaged ? [] : [app.getAppPath()];
  // Liberamos el bloqueo de instancia única antes de abrir la instancia elevada para que no se cierre sola
  app.releaseSingleInstanceLock();
  const res = await relaunchAsAdmin({
    execPath: process.execPath,
    args: launchArgs,
    cwd: process.cwd(),
  });
  if (res.ok) {
    setTimeout(() => app.quit(), 150);
    return { ok: true, relaunching: true };
  }
  // Si el usuario canceló UAC o falló el lanzamiento, recuperamos el bloqueo y NO cerramos la app
  app.requestSingleInstanceLock();
  return res;
});

ipcMain.handle('xh:open-data-folder', async () => {
  const err = await shell.openPath(app.getPath('userData'));
  return { ok: !err, error: err || null };
});

ipcMain.handle('xh:export-diagnostics', async () => {
  if (!win || win.isDestroyed()) return { canceled: true };
  const stamp = new Date().toISOString().slice(0, 10);
  const res = await dialog.showSaveDialog(win, {
    title: 'Exportar diagnóstico — XHANNIZER0',
    defaultPath: path.join(app.getPath('desktop'), `XHANNIZER0-diagnostico-${stamp}.zip`),
    filters: [{ name: 'Archivo ZIP', extensions: ['zip'] }],
  });
  if (res.canceled || !res.filePath) return { canceled: true };
  const backups = listBackups().map((b) => ({ ...b, journal: pendingEntries(b.id).map((e) => ({ type: e.type, label: e.label, at: e.at })) }));
  return maintenance.exportDiagnostics({
    destFile: res.filePath,
    data: {
      'app.json': { app: 'XHANNIZER0', version: app.getVersion(), electron: process.versions.electron, os: `${require('os').release()} ${process.arch}`, portable: Boolean(process.env.PORTABLE_EXECUTABLE_DIR), createdAt: new Date().toISOString() },
      'hardware.json': getLastHardwareScan() || {},
      'chequeo-pc.json': getLastPcCheck() || {},
      'respaldos.json': backups,
      'acciones.json': readActionLog(500),
      'errores.json': readErrorLog(),
      'antes-y-despues.json': benchmark.getBenchmark(),
      'LEEME.txt': 'Diagnóstico generado por XHANNIZER0. Contiene el hardware detectado, el resultado del chequeo de PC, la lista de respaldos y el historial de acciones de la app. No incluye contraseñas ni archivos personales. Incluye el nombre del equipo y rutas de carpetas: revísalo antes de compartirlo.',
    },
  });
});

// ---------- Reiniciar el Explorador (para ver ajustes de Windows 11)
ipcMain.handle('xh:restart-explorer', async () => {
  const ask = await confirmDialog({
    type: 'question',
    buttons: ['Reiniciar Explorador', 'Cancelar'],
    defaultId: 0,
    cancelId: 1,
    title: 'Reiniciar Explorador de Windows — XHANNIZER0',
    message: '¿Reiniciar el Explorador de Windows ahora?',
    detail: 'La barra de tareas parpadeará unos segundos y se cerrarán las ventanas abiertas del Explorador de archivos (cancela si estás copiando archivos en este momento).',
  });
  if (!ask.confirmed) return { ok: false, canceled: true };
  return restartExplorer();
});

// ---------- Migrar mi PC
const KNOWN_FOLDERS = [
  { key: 'desktop', name: 'Escritorio' },
  { key: 'documents', name: 'Documentos' },
  { key: 'pictures', name: 'Imágenes' },
  { key: 'music', name: 'Música' },
  { key: 'videos', name: 'Videos' },
  { key: 'downloads', name: 'Descargas' },
];
const knownFolderPath = (key) => {
  if (!KNOWN_FOLDERS.some((f) => f.key === key)) return null;
  try {
    return app.getPath(key);
  } catch {
    return null;
  }
};
let migrationBusy = false;
const sendMigrationProgress = (p) => {
  if (win && !win.isDestroyed()) win.webContents.send('xh:migration-progress', p);
};

ipcMain.handle('xh:migration-folders', async () => ({
  folders: KNOWN_FOLDERS.map((f) => ({ ...f, path: knownFolderPath(f.key) })).filter((f) => f.path && fs.existsSync(f.path)),
}));

ipcMain.handle('xh:migration-measure', async (_event, folderPath) => {
  if (typeof folderPath !== 'string' || !path.isAbsolute(folderPath) || !fs.existsSync(folderPath)) return { ok: false };
  return { ok: true, ...(await migration.measureFolder(folderPath)) };
});

ipcMain.handle('xh:migration-export', async (_event, payload) => {
  if (migrationBusy) return { ok: false, error: 'Ya hay una migración en curso.' };
  const destDir = typeof payload?.destDir === 'string' ? path.resolve(payload.destDir) : '';
  if (!destDir || !LOCAL_DRIVE_PATH_RE.test(destDir)) {
    return { ok: false, error: 'Elige una carpeta o unidad USB de destino.' };
  }
  if (!isSafeDestinationDir(destDir, isProtectedSystemDir)) {
    return { ok: false, error: 'Por seguridad no se puede exportar una migración dentro de carpetas del sistema ni raíces protegidas.' };
  }
  const folders = (Array.isArray(payload?.folders) ? payload.folders : [])
    .map((f) => {
      if (f?.key) {
        const known = KNOWN_FOLDERS.find((k) => k.key === f.key);
        return known ? { key: known.key, name: known.name, path: knownFolderPath(known.key) } : null;
      }
      return typeof f?.path === 'string' && path.isAbsolute(f.path) ? { name: path.basename(f.path), path: f.path } : null;
    })
    .filter((f) => f && f.path && fs.existsSync(f.path));
  // Ajustes que ya tienes aplicados en este PC: se proponen para el PC nuevo
  // (excluye energía extrema e hibernación para no heredarlos por error en un portátil)
  const EXCLUDE_MIGRATION = new Set(['win-refresh-rate', 'win-hibernation-off', 'win-ultimate-power']);
  const audit = await scanWindowsSettings(getLastHardwareScan()?.system || null);
  const settingIds = (audit.items || []).filter((i) => i.isOptimal && !EXCLUDE_MIGRATION.has(i.id)).map((i) => i.id);
  const catalog = await getCatalogWithStatusAsync();
  migrationBusy = true;
  try {
    sendMigrationProgress({ step: 'Midiendo el rendimiento actual («antes»)…', percent: 2 });
    const snap = await benchmark.takeSnapshot({ startupEnabled: await countStartupEnabled() });
    const before = snap.ok ? benchmark.sanitizeSnapshot({ ...snap.snapshot, pcName: require('os').hostname() }) : null;
    return await migration.exportMigration({
      destDir,
      folders,
      settingIds,
      catalog,
      profile: payload?.profile || null,
      before,
      onProgress: sendMigrationProgress,
    });
  } finally {
    migrationBusy = false;
  }
});

ipcMain.handle('xh:migration-open', async () => {
  if (!win || win.isDestroyed()) return { canceled: true };
  const res = await dialog.showOpenDialog(win, {
    title: 'Abrir migración XHANNIZER0',
    filters: [{ name: 'Migración XHANNIZER0', extensions: ['json'] }],
    properties: ['openFile'],
  });
  if (res.canceled || !res.filePaths?.[0]) return { canceled: true };
  const mig = migration.readMigration(res.filePaths[0]);
  if (!mig.ok) return mig;
  allowedMigrationWingetIds.clear();
  for (const p of mig.packages || []) {
    if (p?.wingetId) allowedMigrationWingetIds.add(String(p.wingetId).toLowerCase());
  }
  const importedBaseline = mig.before ? benchmark.importBaseline(mig.before).imported : false;
  delete mig.before;
  const catalog = await getCatalogWithStatusAsync();
  const installedIds = new Set(catalog.filter((c) => c.installed && c.wingetId).map((c) => c.wingetId.toLowerCase()));
  return {
    ...mig,
    packages: mig.packages.map((p) => ({ ...p, installed: installedIds.has(p.wingetId.toLowerCase()) })),
    importedBaseline,
  };
});

ipcMain.handle('xh:migration-restore-folders', async (_event, payload) => {
  if (migrationBusy) return { ok: false, error: 'Ya hay una migración en curso.' };
  migrationBusy = true;
  try {
    return await migration.restoreFolders({
      manifestPath: payload?.manifestPath,
      folderIds: Array.isArray(payload?.folderIds) ? payload.folderIds.map(String) : [],
      resolveKnown: knownFolderPath,
      onProgress: sendMigrationProgress,
    });
  } finally {
    migrationBusy = false;
  }
});

// ---------- Crear Kit USB Post-Formateo (script offline + manifiesto)
const KIT_WINGET_ID_RE = /^[A-Za-z0-9][A-Za-z0-9.+_-]{1,120}$/;
ipcMain.handle('xh:create-usb-kit', async (_event, payload) => {
  const destBase = typeof payload?.destDir === 'string' ? path.resolve(payload.destDir) : '';
  const wingetIds = Array.isArray(payload?.wingetIds)
    ? Array.from(new Set(payload.wingetIds.map(String).filter((id) => KIT_WINGET_ID_RE.test(id)))).slice(0, 200)
    : [];
  if (!destBase || !LOCAL_DRIVE_PATH_RE.test(destBase)) {
    return { ok: false, error: 'Selecciona una carpeta o unidad USB de destino.' };
  }
  if (!isSafeDestinationDir(destBase, isProtectedSystemDir)) {
    return { ok: false, error: 'Por seguridad no se puede crear el Kit USB dentro de carpetas críticas de Windows.' };
  }

  const kitDir = path.join(destBase, 'XHANNIZER0_USB_Kit');
  fs.mkdirSync(kitDir, { recursive: true });

  const list = wingetIds.length
    ? wingetIds
    : ['Brave.Brave', '7zip.7zip', 'Microsoft.VCRedist.2015+.x64', 'REALiX.HWiNFO', 'Valve.Steam'];

  const psContent = [
    '# XHANNIZER0 — Kit Post-Formateo USB (Xhanni Studios)',
    '# Ejecuta este script en PowerShell tras formatear Windows para instalar tu seleccion en lote.',
    '$packages = @(',
    ...list.map((id) => `  '${id}'`),
    ')',
    'foreach ($pkg in $packages) {',
    '  Write-Host "Instalando $pkg..." -ForegroundColor Cyan',
    '  winget install --id $pkg --exact --silent --accept-package-agreements --accept-source-agreements',
    '}',
    'Write-Host "Kit XHANNIZER0 completado." -ForegroundColor Green',
    'Pause',
  ].join('\r\n');

  fs.writeFileSync(path.join(kitDir, 'instalar-kit-xhannizer0.ps1'), psContent, 'utf8');
  fs.writeFileSync(
    path.join(kitDir, 'kit-manifest.json'),
    JSON.stringify({ app: 'XHANNIZER0', studio: 'Xhanni Studios', createdAt: new Date().toISOString(), packages: list }, null, 2),
    'utf8'
  );
  return { ok: true, kitDir, count: list.length };
});

// ---------- Errores que reporta la interfaz
let rendererErrorCount = 0;
ipcMain.handle('xh:report-error', async (_event, payload) => {
  if (rendererErrorCount >= 30) return { ok: false }; // evita llenar el registro si algo entra en bucle
  rendererErrorCount += 1;
  recordError('renderer', { message: payload?.message, stack: payload?.stack });
  return { ok: true };
});

// ---------- Asistente de BIOS
const motherboardInfo = () => {
  const board = getLastHardwareScan()?.drivers?.find((d) => d.category === 'motherboard');
  const vendor = board?.vendor || '';
  return { manufacturer: vendor, product: board?.name ? board.name.replace(vendor, '').trim() : '', brandSystem: Boolean(board?.oem) };
};

ipcMain.handle('xh:bios-guide', async (_event, payload) => {
  const showAll = Boolean(payload?.all);
  const lastCheck = getLastPcCheck();
  const checks = showAll ? undefined : lastCheck?.checks || [];
  const capabilities = lastCheck?.capabilities || null;
  return { ok: true, ...bios.getBiosGuide({ ...motherboardInfo(), checks, capabilities, showAll }) };
});

// VBIOS con Resizable BAR: descarga el actualizador oficial del fabricante, verifica su SHA-256 y lo abre.
// El flasheo lo hace la herramienta oficial (que revisa la tarjeta); XHANNIZER0 nunca graba un VBIOS.
let vbiosBusy = false;
ipcMain.handle('xh:vbios-update', async () => {
  if (vbiosBusy) return { ok: false, error: 'Ya se está descargando el actualizador.' };
  const tool = getLastPcCheck()?.rebar?.next?.tool;
  if (!tool) return { ok: false, error: 'No hay un actualizador oficial verificado para tu tarjeta. Vuelve a ejecutar el Chequeo de PC.' };
  vbiosBusy = true;
  try {
    const fetchAsus = (url) => biosUpdate.fetchWithTimeout(url, 300000);
    const latest = await lookupVbiosTool(tool, { fetch: fetchAsus });
    if (!latest.ok) return latest;
    const ok = await confirmDialog({
      type: 'warning',
      buttons: ['Descargar y abrir', 'Cancelar'],
      defaultId: 1,
      cancelId: 1,
      title: 'Actualizar VBIOS — XHANNIZER0',
      message: `¿Actualizo el VBIOS de tu RTX ${tool.chip} con la herramienta oficial de ${tool.maker} (${latest.version})?`,
      detail: [
        `Se descarga desde el servidor oficial de ${tool.maker}, se verifica la huella SHA-256 que publica ${tool.maker} y se abre. La herramienta revisa tu tarjeta antes de grabar.`,
        'Mientras actualiza:',
        '• Cierra juegos y programas que usen la tarjeta.',
        '• No apagues ni reinicies el PC hasta que la herramienta termine (puede quedar la pantalla negra unos segundos).',
        'Después reinicia y activa Resizable BAR en la BIOS.',
      ].join('\n'),
    });
    if (!ok.confirmed) return { ok: false, canceled: true };
    const res = await downloadVbiosTool(latest, { fetch: fetchAsus });
    logAction('vbios', { label: `Actualizador de VBIOS ${tool.maker} ${latest.version}`, ok: res.ok, detail: res.error || res.file });
    if (!res.ok) return res;
    const err = await shell.openPath(res.file);
    if (err) return { ok: false, error: `No se pudo abrir el actualizador (${err}).` };
    return { ok: true, version: res.version, maker: tool.maker };
  } finally {
    vbiosBusy = false;
  }
});

// Prepara una USB con la última BIOS oficial (descarga + SHA-256 + copia). Nunca flashea desde Windows.
let biosUsbBusy = false;
ipcMain.handle('xh:bios-usb', async () => {
  if (biosUsbBusy) return { ok: false, error: 'Ya se está preparando la USB.' };
  const look = lastBiosLookup;
  if (!look?.isNewer || !look.latest?.sha256 || !look.boardCode) {
    return { ok: false, error: 'No hay una BIOS nueva verificada para tu placa. Vuelve a escanear el hardware.' };
  }
  biosUsbBusy = true;
  try {
    const drives = await biosUpdate.listUsbDrives();
    if (!drives.length) {
      return { ok: false, error: 'Conecta una memoria USB en FAT32 y vuelve a intentarlo.' };
    }
    const shown = drives.slice(0, 4);
    const pick = await confirmDialog({
      type: 'question',
      buttons: [...shown.map((d) => `${d.letter} ${d.label} (${d.sizeGb} GB, ${d.fileSystem || '?'})`), 'Cancelar'],
      defaultId: shown.length,
      cancelId: shown.length,
      title: 'BIOS por USB — XHANNIZER0',
      message: `¿En qué memoria USB copio la BIOS ${look.latest.version}?`,
      detail: 'Se descarga desde el servidor oficial de MSI, se verifica su huella SHA-256 y se copia a la raíz de la USB. No se toca la BIOS desde Windows. Si la USB no está en FAT32 te preguntaré antes de formatearla.',
    });
    if (pick.response < 0 || pick.response >= shown.length) return { ok: false, canceled: true };
    const chosen = shown[pick.response];

    // M-Flash solo lee FAT32: si no lo está, se ofrece formatear con doble confirmación (borra todo).
    if (!/^FAT32$/i.test(chosen.fileSystem)) {
      const first = await confirmDialog({
        type: 'warning',
        buttons: ['Formatear en FAT32', 'Cancelar'],
        defaultId: 1,
        cancelId: 1,
        title: 'La USB no está en FAT32 — XHANNIZER0',
        message: `La USB ${chosen.letter} «${chosen.label}» está en ${chosen.fileSystem || 'formato desconocido'}.`,
        detail: 'La BIOS solo lee memorias en FAT32. Puedo formatearla, pero eso BORRA TODO lo que tiene. Si tienes archivos ahí, cancela y cópialos antes.',
      });
      if (!first.confirmed) return { ok: false, canceled: true };
      const second = await confirmDialog({
        type: 'warning',
        buttons: [`Sí, borrar ${chosen.letter} y formatear`, 'Cancelar'],
        defaultId: 1,
        cancelId: 1,
        title: 'Confirmar formateo — XHANNIZER0',
        message: `¿Seguro? Se borrará todo en ${chosen.letter} «${chosen.label}» (${chosen.sizeGb} GB).`,
        detail: 'Esto no se puede deshacer.',
      });
      if (!second.confirmed) return { ok: false, canceled: true };
      const fmt = await biosUpdate.formatUsbFat32(chosen);
      logAction('bios', { label: `USB ${chosen.letter} formateada en FAT32`, ok: fmt.ok, detail: fmt.error });
      if (!fmt.ok) return fmt;
    }
    const emit = (detail) => {
      if (win && !win.isDestroyed()) win.webContents.send('xh:bios-usb-progress', { detail });
    };
    const res = await biosUpdate.prepareBiosUsb({ latest: look.latest, boardCode: look.boardCode, drive: chosen.letter, onProgress: emit });
    logAction('bios', { label: `BIOS ${look.latest.version} copiada a USB`, ok: res.ok, detail: res.error || res.file });
    if (!res.ok) return res;
    const steps = await confirmDialog({
      type: 'info',
      buttons: ['Reiniciar a la BIOS', 'Más tarde'],
      defaultId: 1,
      cancelId: 1,
      title: 'USB lista — XHANNIZER0',
      message: `La BIOS ${res.version} está en la USB ${res.drive} (${res.file}).`,
      detail: [
        'Para instalarla de forma segura:',
        '1. Deja la USB conectada (mejor en un puerto trasero de la placa).',
        `2. Entra a la BIOS y abre ${look.flashTool}.`,
        `3. Elige el archivo ${res.file} y confirma.`,
        '4. No apagues ni reinicies el PC mientras se actualiza; puede reiniciarse varias veces solo.',
        '5. Al terminar, la BIOS vuelve a valores de fábrica: reactiva XMP/EXPO y revisa el arranque.',
      ].join('\n'),
    });
    if (steps.confirmed) {
      const reboot = await bios.rebootToFirmware();
      return { ...res, reboot };
    }
    return res;
  } finally {
    biosUsbBusy = false;
  }
});

// USB de instalación de Windows: abre la Media Creation Tool oficial (verificada por firma)
let mediaBusy = false;
ipcMain.handle('xh:windows-usb', async () => {
  if (mediaBusy) return { ok: false, error: 'Ya se está abriendo la herramienta.' };
  mediaBusy = true;
  try {
    const res = await windowsMedia.launchMediaCreationTool((detail) => {
      if (win && !win.isDestroyed()) win.webContents.send('xh:windows-usb-progress', { detail });
    });
    logAction('windows-usb', { label: 'Media Creation Tool de Microsoft', ok: res.ok, detail: res.error });
    return res;
  } finally {
    mediaBusy = false;
  }
});

ipcMain.handle('xh:reboot-to-bios', async () => {
  const ask = await confirmDialog({
    type: 'warning',
    buttons: ['Reiniciar a la BIOS', 'Cancelar'],
    defaultId: 1,
    cancelId: 1,
    title: 'Reiniciar a la BIOS — XHANNIZER0',
    message: '¿Reiniciar ahora y entrar directo a la BIOS?',
    detail: 'Guarda tu trabajo y cierra los programas abiertos. El PC se reiniciará en 5 segundos. Para salir de la BIOS sin cambios, elige «Exit without saving».',
  });
  if (!ask.confirmed) return { ok: false, canceled: true };
  const res = await bios.rebootToFirmware();
  logAction('bios', { label: 'Reinicio a la BIOS', ok: res.ok });
  return res;
});

// ---------- Limpieza post-formateo
let cleanupBusy = false;
ipcMain.handle('xh:cleanup-scan', async () => cleanup.scanCleanup());
ipcMain.handle('xh:cleanup-run', withVerifiedBackup(async (payload) => {
  if (cleanupBusy) return { ok: false, error: 'Ya hay una limpieza en curso.' };
  const ids = (Array.isArray(payload?.ids) ? payload.ids : []).filter((id) => cleanup.ITEMS[id]);
  if (!ids.length) return { ok: false, error: 'No elegiste nada para limpiar.' };
  const names = ids.map((id) => `• ${cleanup.ITEMS[id].name}`).join('\n');
  const ask = await confirmDialog({
    type: 'warning',
    buttons: ['Borrar definitivamente', 'Cancelar'],
    defaultId: 1,
    cancelId: 1,
    title: 'Limpieza — XHANNIZER0',
    message: 'Se borrará lo siguiente (no va a la papelera y no se puede deshacer):',
    detail: `${names}${ids.includes('windows-old') ? '\n\nAl borrar Windows.old ya no podrás volver a la versión anterior de Windows.' : ''}`,
  });
  if (!ask.confirmed) return { ok: false, canceled: true };
  cleanupBusy = true;
  try {
    // La limpieza no se puede revertir archivo por archivo, pero exige un
    // respaldo verificado y queda registrada como irreversible en el diario.
    return await withUndo(payload.backupId, 'disk', { actionId: 'clean-temp-cache' }, () => cleanup.runCleanup(ids, (p) => {
      if (win && !win.isDestroyed()) win.webContents.send('xh:cleanup-progress', p);
    }));
  } finally {
    cleanupBusy = false;
  }
}));

// ---------- Antes y después
ipcMain.handle('xh:benchmark-get', async () => benchmark.getBenchmark());
async function countStartupEnabled() {
  const startup = await listStartupApps();
  return (startup.items || []).filter((s) => s.enabled !== false).length;
}

ipcMain.handle('xh:benchmark-take', async (_event, payload) => {
  const res = await benchmark.takeSnapshot({ startupEnabled: await countStartupEnabled() });
  if (!res.ok) return res;
  return benchmark.saveSnapshot(res.snapshot, Boolean(payload?.asBaseline));
});
ipcMain.handle('xh:benchmark-share', async (_event, rect) => {
  if (!win || win.isDestroyed()) return { canceled: true };
  const r = rect && ['x', 'y', 'width', 'height'].every((k) => Number.isFinite(rect[k]))
    ? { x: Math.max(0, Math.round(rect.x)), y: Math.max(0, Math.round(rect.y)), width: Math.round(rect.width), height: Math.round(rect.height) }
    : undefined;
  const image = await win.webContents.capturePage(r);
  const res = await dialog.showSaveDialog(win, {
    title: 'Guardar imagen — XHANNIZER0',
    defaultPath: path.join(app.getPath('pictures'), `XHANNIZER0-antes-y-despues-${new Date().toISOString().slice(0, 10)}.png`),
    filters: [{ name: 'Imagen PNG', extensions: ['png'] }],
  });
  if (res.canceled || !res.filePath) return { canceled: true };
  fs.writeFileSync(res.filePath, image.toPNG());
  return { ok: true, path: res.filePath };
});

// ---------- Prueba de estabilidad
ipcMain.handle('xh:stability-run', async (_event, payload) => {
  const res = await stability.runStabilityTest({
    minutes: payload?.minutes,
    memoryPercent: payload?.memoryPercent,
    onProgress: (p) => {
      if (win && !win.isDestroyed()) win.webContents.send('xh:stability-progress', p);
    },
  });
  if (res.ok) logAction('stability', { label: `Prueba de estabilidad (${res.minutes} min)`, ok: res.stable, errors: res.errors, wheaErrors: res.wheaErrors });
  return res;
});
ipcMain.handle('xh:stability-stop', async () => stability.stopStabilityTest());

// ---------- Perfiles con código
// El código viaja en el #fragmento: la web nunca lo recibe (los navegadores no envían el fragmento).
const PROFILE_WEB = 'https://xhannistudios.org/xhannizer0/perfil#';
ipcMain.handle('xh:profile-code-encode', async (_event, payload) => {
  const res = encodeProfileCode(payload || {});
  if (!res.ok) return res;
  clipboard.writeText(res.code);
  const link = PROFILE_WEB + res.code;
  let qrSvg = null;
  // Un QR con más de ~1500 caracteres ya no se lee bien con el celular
  if (link.length <= 1500) {
    try {
      qrSvg = await QRCode.toString(link, { type: 'svg', errorCorrectionLevel: 'L', margin: 1 });
    } catch {
      qrSvg = null;
    }
  }
  return { ...res, link, qrSvg };
});
ipcMain.handle('xh:copy-text', async (_event, text) => {
  if (typeof text !== 'string' || text.length > 20000) return { ok: false };
  clipboard.writeText(text);
  return { ok: true };
});

// Enlaces xhannizer0://perfil/XHZ1-… (desde la web o un QR): se cargan para revisar, nunca se aplican solos
const PROFILE_LINK_RE = /^xhannizer0:\/\/perfil\/?(XHZ1-[A-Za-z0-9_-]{4,12000})/i;
function profileCodeFromArgv(argv) {
  for (const a of argv || []) {
    const m = String(a).match(PROFILE_LINK_RE);
    if (m) return m[1];
  }
  return null;
}
let pendingProfileCode = profileCodeFromArgv(process.argv);
function deliverProfileCode(code) {
  if (!code) return;
  if (win && !win.isDestroyed() && !win.webContents.isLoading()) {
    win.webContents.send('xh:profile-link', { code });
    pendingProfileCode = null;
  } else {
    pendingProfileCode = code;
  }
}
ipcMain.handle('xh:profile-link-pending', async () => {
  const code = pendingProfileCode;
  pendingProfileCode = null;
  return code ? { code } : null;
});
ipcMain.handle('xh:profile-code-decode', async (_event, code) => decodeProfileCode(code));

// ---------- Punto de restauración de Windows
ipcMain.handle('xh:create-restore-point', async () => {
  const res = await maintenance.createRestorePoint('XHANNIZER0');
  logAction('restore-point', { label: 'Punto de restauración de Windows', ok: res.ok });
  return res;
});

// ---------- Modo técnico: informe PDF para el cliente
ipcMain.handle('xh:report-pdf', async (_event, payload) => {
  if (!win || win.isDestroyed()) return { canceled: true };
  const clip = (v, n) => String(v || '').slice(0, n);
  const since = payload?.since ? new Date(payload.since).getTime() : 0;
  const catalog = await getCatalogWithStatusAsync();
  const html = buildReportHtml({
    client: clip(payload?.client, 80),
    technician: clip(payload?.technician, 80),
    business: clip(payload?.business, 80),
    notes: clip(payload?.notes, 3000),
    hardware: getLastHardwareScan(),
    pcCheck: getLastPcCheck(),
    comparison: benchmark.getBenchmark().comparison,
    installedApps: catalog.filter((c) => c.installed).map((c) => c.name),
    actions: readActionLog(300).filter((e) => !since || new Date(e.at).getTime() >= since).slice(0, 120),
  });
  const finalHtml = trHtml(html);
  const res = await dialog.showSaveDialog(win, {
    title: 'Guardar informe — XHANNIZER0',
    defaultPath: path.join(app.getPath('documents'), `Informe-${clip(payload?.client, 40).replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'cliente'}-${new Date().toISOString().slice(0, 10)}.pdf`),
    filters: [{ name: 'Documento PDF', extensions: ['pdf'] }],
  });
  if (res.canceled || !res.filePath) return { canceled: true };
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xhannizer0-informe-'));
  const tmp = path.join(tmpDir, 'informe.html');
  fs.writeFileSync(tmp, finalHtml, 'utf8');
  const pdfWin = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false },
  });
  pdfWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  pdfWin.webContents.on('will-navigate', (event, url) => {
    if (!isAllowedRendererNavigation(url, tmp)) event.preventDefault();
  });
  try {
    await pdfWin.loadFile(tmp);
    const pdf = await pdfWin.webContents.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true });
    fs.writeFileSync(res.filePath, pdf);
    logAction('report', { label: `Informe para ${clip(payload?.client, 40) || 'cliente'}`, ok: true });
    return { ok: true, path: res.filePath };
  } catch (err) {
    return { ok: false, error: `No se pudo crear el PDF: ${err.message}` };
  } finally {
    pdfWin.destroy();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------- Piloto automático
ipcMain.handle('xh:autopilot-get', async () => ({
  ok: true,
  state: autopilot.readAutopilot(),
  resumed: process.argv.includes(autopilot.RESUME_FLAG),
}));
ipcMain.handle('xh:autopilot-save', async (_event, data) => autopilot.saveAutopilot(data || null));
ipcMain.handle('xh:autopilot-reboot', async () => {
  const ask = await confirmDialog({
    type: 'warning',
    buttons: ['Reiniciar en 15 s', 'Cancelar'],
    defaultId: 1,
    cancelId: 1,
    title: 'Reiniciar PC — Piloto automático',
    message: '¿Reiniciar Windows ahora para continuar el Piloto automático?',
    detail: 'Guarda tu trabajo y cierra los programas abiertos. El equipo se reiniciará en 15 segundos y XHANNIZER0 volverá a abrirse solo al iniciar sesión.',
  });
  if (!ask.confirmed) return { ok: false, canceled: true };
  const res = await autopilot.scheduleResumeAndReboot({
    execPath: process.execPath,
    appPath: app.getAppPath(),
    isPackaged: app.isPackaged,
    portableExe: process.env.PORTABLE_EXECUTABLE_FILE || null,
  });
  logAction('autopilot', { label: 'Reinicio para continuar el piloto automático', ok: res.ok });
  return res;
});
ipcMain.handle('xh:autopilot-cancel-reboot', async () => autopilot.cancelResume());

app.on('second-instance', (_event, argv) => {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.focus();
  deliverProfileCode(profileCodeFromArgv(argv));
});

// ---------- Catálogo remoto (correcciones sin publicar una versión nueva)
const CATALOG_OVERRIDES_URL = 'https://raw.githubusercontent.com/Xanssj/XHANNIZER0/main/catalog-overrides.json';
const catalogCacheFile = () => path.join(app.getPath('userData'), 'catalog-overrides.json');

function loadCachedCatalogOverrides() {
  try {
    setCatalogOverrides(JSON.parse(fs.readFileSync(catalogCacheFile(), 'utf8')));
  } catch {
    // Sin caché todavía: se usa el catálogo incluido en la app
  }
}

function refreshRemoteCatalog() {
  const req = https.get(CATALOG_OVERRIDES_URL, { headers: { 'User-Agent': 'XHANNIZER0' }, timeout: 6000 }, (res) => {
    if (res.statusCode !== 200) {
      res.resume();
      return;
    }
    let raw = '';
    res.setEncoding('utf8');
    res.on('data', (c) => {
      raw += c;
      if (raw.length > 512 * 1024) req.destroy(); // Un catálogo de correcciones nunca debería pesar tanto
    });
    res.on('end', () => {
      try {
        const data = JSON.parse(raw);
        if (data?.format !== 1) return;
        setCatalogOverrides(data);
        fs.writeFileSync(catalogCacheFile(), JSON.stringify(data), 'utf8');
      } catch {
        // JSON inválido: se mantiene la versión anterior
      }
    });
  });
  req.on('error', () => {});
  req.on('timeout', () => req.destroy());
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  loadCachedCatalogOverrides();
  refreshRemoteCatalog();
  if (app.isPackaged) app.setAsDefaultProtocolClient('xhannizer0');
  createWindow();
  appUpdater.init({
    checkLatest: checkLatestRelease,
    onState: (st) => {
      if (win && !win.isDestroyed()) win.webContents.send('xh:update-state', st);
    },
  });
});
app.on('window-all-closed', () => app.quit());
