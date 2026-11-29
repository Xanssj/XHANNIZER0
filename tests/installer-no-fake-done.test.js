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
