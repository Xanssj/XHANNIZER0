'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const installer = require(path.join(__dirname, '..', 'src', 'backend', 'installer'));
const { installSingleItem } = installer;

const EXPECTED_SHA = 'a'.repeat(64);

function fakeDownload(url, dest, onProgress, opts) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, 'contenido de prueba');
  if (typeof onProgress === 'function') onProgress(100);
  return Promise.resolve(dest);
}

function collectEvents() {
  const events = [];
  return { events, emit: (event) => events.push(event) };
}

test('instalador directo verificado no marca done/100 % aunque se abra el asistente', async () => {
  const { events, emit } = collectEvents();
  const opened = [];
  const dest = path.join(installer.DOWNLOAD_DIR, 'fake-direct-setup.exe');
  const item = {
    id: 'fake-direct',
    installerKind: 'launcher-installer',
    directInstallUrl: 'https://vendor.example/setup.exe',
    expectedSha256: EXPECTED_SHA,
    officialUrl: 'https://vendor.example',
  };
  const deps = {
    findCatalogItem: () => item,
    wingetAvailableCheck: async () => false,
    download: fakeDownload,
    verifyFile: async () => ({ sha256Matches: true, signatureStatus: 'Firma válida', sha256Full: EXPECTED_SHA }),
    openInstaller: async (file) => { opened.push(file); return ''; },
  };
  try {
    const result = await installSingleItem({ id: 'fake-direct', type: 'catalog', name: 'Fake Direct' }, emit, deps);
    assert.strictEqual(result.ok, false);
    assert.ok(!events.some((e) => e.state === 'done' || e.progress === 100), 'no debe cerrar con done/100 %');
    assert.ok(events.some((e) => e.state === 'warning' && e.progress === 96), 'debe quedar en aviso 96 %');
    assert.strictEqual(opened.length, 1);
  } finally {
    try { fs.rmSync(dest, { force: true }); } catch { /* ignorar */ }
  }
});

test('SHA-256 distinto bloquea la ejecución del instalador', async () => {
  const { events, emit } = collectEvents();
  const opened = [];
  const dest = path.join(installer.DOWNLOAD_DIR, 'fake-badsha-setup.exe');
  const item = {
    id: 'fake-badsha',
    installerKind: 'launcher-installer',
    directInstallUrl: 'https://vendor.example/setup.exe',
    expectedSha256: EXPECTED_SHA,
    officialUrl: 'https://vendor.example',
  };
  const deps = {
    findCatalogItem: () => item,
    wingetAvailableCheck: async () => false,
    download: fakeDownload,
    verifyFile: async () => ({ sha256Matches: false, signatureStatus: 'Firma válida', sha256Full: 'b'.repeat(64) }),
    openInstaller: async (file) => { opened.push(file); return ''; },
  };
  try {
    const result = await installSingleItem({ id: 'fake-badsha', type: 'catalog', name: 'Fake Bad SHA' }, emit, deps);
    assert.strictEqual(result.ok, false);
    assert.ok(events.some((e) => e.state === 'warning' && /SHA-256/.test(e.detail)));
    assert.strictEqual(opened.length, 0, 'no debe ejecutar un binario con hash distinto');
    assert.ok(!events.some((e) => e.state === 'done' || e.progress === 100));
  } finally {
    try { fs.rmSync(dest, { force: true }); } catch { /* ignorar */ }
  }
});

test('WinGet exitoso sin verificación no marca done/100 %', async () => {
  const { events, emit } = collectEvents();
  const item = { id: 'fake-winget', wingetId: 'Vendor.Fake', installerKind: 'msi', officialUrl: 'https://vendor.example' };
  const deps = {
    findCatalogItem: () => item,
    wingetAvailableCheck: async () => true,
    runWinget: async () => ({ ok: true }),
    verifyCatalogItem: async () => ({ installed: false }),
  };
  const result = await installSingleItem({ id: 'fake-winget', type: 'catalog', name: 'Fake WinGet' }, emit, deps);
  assert.strictEqual(result.ok, false);
  assert.ok(!events.some((e) => e.state === 'done' || e.progress === 100), 'no debe cerrar con done/100 %');
  assert.ok(events.some((e) => e.state === 'warning' && e.progress === 96));
});

test('WinGet: el código de salida sin signo se normaliza y «ya instalado» no es fallo', () => {
  const { normalizeWingetExitCode, wingetReportsAlreadyInstalled, summarizeWingetOutput } = installer._internals;
  assert.strictEqual(normalizeWingetExitCode(-1978335189), 2316632107);
  assert.strictEqual(normalizeWingetExitCode(0x8A15002B), 0x8A15002B);
  assert.strictEqual(normalizeWingetExitCode(null), null);
  assert.strictEqual(wingetReportsAlreadyInstalled(2316632107, ''), true);
  assert.strictEqual(wingetReportsAlreadyInstalled(-1978335189, ''), true);
  assert.strictEqual(wingetReportsAlreadyInstalled(null, 'No se encontró una actualización aplicable.'), true);
  assert.strictEqual(wingetReportsAlreadyInstalled(null, 'No applicable installer found'), true);
  assert.strictEqual(wingetReportsAlreadyInstalled(null, 'No available upgrade found'), true);
  assert.strictEqual(wingetReportsAlreadyInstalled(0x8A150011, 'Instalación fallida'), false);
  assert.strictEqual(summarizeWingetOutput('\u001b[31mError\u001b[0m\r\nlínea 2\n\n'), 'Error | línea 2');
});

test('WinGet ya instalado confirma la app sin descargar nada', async () => {
  const { events, emit } = collectEvents();
  const downloaded = [];
  const item = {
    id: 'fake-winget-latest',
    wingetId: 'Vendor.Fake',
    installerKind: 'launcher-installer',
    directInstallUrl: 'https://vendor.example/setup.exe',
    expectedSha256: EXPECTED_SHA,
    officialUrl: 'https://vendor.example',
  };
  const deps = {
    findCatalogItem: () => item,
    wingetAvailableCheck: async () => true,
    runWinget: async () => ({ ok: true, alreadyLatest: true }),
    verifyCatalogItem: async () => ({ installed: true, installedPath: 'C:\\Apps\\fake.exe' }),
    download: async (...args) => { downloaded.push(args); },
  };
  const result = await installSingleItem({ id: item.id, type: 'catalog', name: 'Fake' }, emit, deps);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(downloaded.length, 0);
  assert.ok(events.some((e) => e.state === 'done' && e.detail === 'Ya tienes la última versión instalada'));
});

test('WinGet falla: no descarga el instalador directo y deja la vía manual', async () => {
  const { events, emit } = collectEvents();
  const downloaded = [];
  const logs = [];
  const item = {
    id: 'furmark2',
    wingetId: 'Geeks3D.FurMark.2',
    installerKind: 'launcher-installer',
    directInstallUrl: 'https://geeks3d.com/FurMark_2.10.2_Win64_Setup.exe',
    expectedSha256: EXPECTED_SHA,
    officialUrl: 'https://geeks3d.com/furmark/',
  };
  const deps = {
    findCatalogItem: () => item,
    wingetAvailableCheck: async () => true,
    runWinget: async () => ({ ok: false, code: 0x8A150011, output: 'Instalación fallida (0x8a150011)' }),
    isAdmin: async () => true,
    download: async (...args) => { downloaded.push(args); },
    logInstallFailure: (entry) => logs.push(entry),
  };
  const result = await installSingleItem({ id: item.id, type: 'catalog', name: 'FurMark 2' }, emit, deps);
  assert.strictEqual(result.ok, false);
  assert.strictEqual(downloaded.length, 0, 'no debe descargar el .exe sin firma');
  assert.ok(events.some((e) => e.state === 'warning' && /Web oficial/.test(e.detail)));
  assert.strictEqual(logs.length, 1);
  assert.strictEqual(logs[0].wingetId, 'Geeks3D.FurMark.2');
  assert.strictEqual(logs[0].code, 0x8A150011);
});

test('WinGet falla por permisos y el reintento elevado lo resuelve', async () => {
  const { events, emit } = collectEvents();
  const item = {
    id: 'fake-elevated',
    wingetId: 'Vendor.Fake',
    installerKind: 'msi',
    installerScope: 'machine',
    officialUrl: 'https://vendor.example',
  };
  let elevatedCalls = 0;
  const deps = {
    findCatalogItem: () => item,
    wingetAvailableCheck: async () => true,
    runWinget: async () => ({ ok: false, code: 0x80070005, output: 'Access is denied.' }),
    isAdmin: async () => false,
    runWingetElevated: async () => {
      elevatedCalls += 1;
      return { ok: true, alreadyLatest: false, code: 0 };
    },
    verifyCatalogItem: async () => ({ installed: true, installedPath: 'C:\\Apps\\fake.exe' }),
  };
  const result = await installSingleItem({ id: item.id, type: 'catalog', name: 'Fake' }, emit, deps);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(elevatedCalls, 1);
  assert.ok(events.some((e) => e.state === 'done' && e.detail === 'Instalado correctamente'));
});

test('WinGet falla y UAC se cancela: aviso claro, sin descarga directa', async () => {
  const { events, emit } = collectEvents();
  const downloaded = [];
  const item = {
    id: 'fake-uac',
    wingetId: 'Vendor.Fake',
    installerKind: 'launcher-installer',
    installerScope: 'machine',
    directInstallUrl: 'https://vendor.example/setup.exe',
    expectedSha256: EXPECTED_SHA,
    officialUrl: 'https://vendor.example',
  };
  const deps = {
    findCatalogItem: () => item,
    wingetAvailableCheck: async () => true,
    runWinget: async () => ({ ok: false, code: 0x80070005, output: 'Access is denied.' }),
    isAdmin: async () => false,
    runWingetElevated: async () => ({ ok: false, cancelled: true, code: null, output: '' }),
    download: async (...args) => { downloaded.push(args); },
  };
  const result = await installSingleItem({ id: item.id, type: 'catalog', name: 'Fake' }, emit, deps);
  assert.strictEqual(result.ok, false);
  assert.strictEqual(downloaded.length, 0);
  assert.ok(events.some((e) => e.state === 'warning' && /UAC/.test(e.detail)));
});

test('WinGet en contexto de administrador: no eleva y explica el conflicto', async () => {
  const { events, emit } = collectEvents();
  const downloaded = [];
  let elevatedCalls = 0;
  const item = {
    id: 'fake-admin-context',
    wingetId: 'Vendor.UserApp',
    installerKind: 'launcher-installer',
    directInstallUrl: 'https://vendor.example/setup.exe',
    expectedSha256: EXPECTED_SHA,
    officialUrl: 'https://vendor.example',
  };
  const deps = {
    findCatalogItem: () => item,
    wingetAvailableCheck: async () => true,
    runWinget: async () => ({
      ok: false,
      code: -1978335107,
      output: 'The requested operation is not permitted from an administrator context on packages installed within the user scope.',
    }),
    isAdmin: async () => true,
    runWingetElevated: async () => { elevatedCalls += 1; return { ok: true, code: 0 }; },
    download: async (...args) => { downloaded.push(args); },
  };
  const result = await installSingleItem({ id: item.id, type: 'catalog', name: 'Fake' }, emit, deps);
  assert.strictEqual(result.ok, false);
  assert.strictEqual(elevatedCalls, 0, 'no debe elevar cuando WinGet prohíbe el contexto de administrador');
  assert.strictEqual(downloaded.length, 0);
  assert.ok(events.some((e) => e.state === 'warning' && /administrador/.test(e.detail)));
});
