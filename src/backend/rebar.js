'use strict';

// Resizable BAR: lista de requisitos y estado real, como el panel Re-BAR de EVGA Precision X1,
// pero para NVIDIA, AMD e Intel. Ante la duda devuelve 'unknown' (nunca un falso aviso).
// XHANNIZER0 nunca flashea un VBIOS por su cuenta: solo descarga el actualizador oficial del fabricante
// (hoy ASUS, el único que publica un archivo único por chip con su SHA-256), lo verifica y lo abre.

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { isStrictHttpsHostUrl } = require('./securityGuards');

// Fabricante de la tarjeta según el subvendor PCI (últimos 4 hex de SUBSYS_xxxxYYYY)
const MAKERS = {
  '10DE': 'NVIDIA (Founders Edition)',
  3842: 'EVGA',
  1043: 'ASUS',
  1462: 'MSI',
  1458: 'Gigabyte',
  '19DA': 'Zotac',
  '196E': 'PNY',
  1569: 'Palit',
  '10B0': 'Gainward',
  '1DA2': 'Sapphire',
  '148C': 'PowerColor',
  1682: 'XFX',
  1849: 'ASRock',
  '8086': 'Intel',
  '1002': 'AMD',
};

// Página oficial de NVIDIA con la actualización de VBIOS de cada fabricante para RTX 30
const NVIDIA_VBIOS_URL = 'https://www.nvidia.com/en-us/geforce/news/geforce-rtx-30-series-resizable-bar-support/';
const MAKER_SUPPORT_URL = {
  EVGA: 'https://www.evga.com/support/download/',
  ASUS: 'https://www.asus.com/support/',
  MSI: 'https://www.msi.com/support/download',
  Gigabyte: 'https://www.gigabyte.com/Support',
};

// RTX 30 lanzadas antes de marzo de 2021 (3060 Ti, 3070, 3080, 3090): pueden traer un VBIOS sin soporte.
// La 3060 y las Ti posteriores (3070 Ti, 3080 Ti, 3090 Ti) ya salieron con soporte.
const EARLY_RTX30_RE = /\bRTX\s*(3060\s*Ti|3070|3080|3090)\b(?!\s*Ti)/i;

// Actualizadores oficiales de ASUS: uno por chip, sirve para todos sus modelos (la herramienta revisa la tarjeta).
// La versión, el enlace y el SHA-256 se leen en el momento de la API pública de soporte de ASUS (GetPDBIOS),
// así una versión nueva de ASUS no rompe el botón. Se consulta un modelo de referencia por chip.
const ASUS_API_HOST = 'www.asus.com';
const ASUS_HOST = 'dlcdnets.asus.com';
const VBIOS_TOOLS = {
  ASUS: {
    '3060 Ti': { model: 'ROG-STRIX-RTX3060TI-O8G-GAMING', file: 'RTX3060Ti' },
    3070: { model: 'ROG-STRIX-RTX3070-O8G-GAMING', file: 'RTX3070' },
    3080: { model: 'ROG-STRIX-RTX3080-O10G-GAMING', file: 'RTX3080' },
    3090: { model: 'ROG-STRIX-RTX3090-O24G-GAMING', file: 'RTX3090' },
  },
};
const MAX_TOOL_BYTES = 64 * 1024 * 1024;

function vbiosToolFor(maker, gpuName) {
  const m = String(gpuName || '').match(EARLY_RTX30_RE);
  if (!m) return null;
  const chip = /Ti/i.test(m[1]) ? '3060 Ti' : m[1];
  return VBIOS_TOOLS[maker]?.[chip] ? { maker, chip } : null;
}

const NVIDIA_MIN_DRIVER = 465.89;
// Sin Resizable BAR la ventana de memoria de video es de 256 MB
const LEGACY_BAR_MB = 256;

function makerFromPnp(pnp) {
  const m = String(pnp || '').match(/SUBSYS_[0-9A-F]{4}([0-9A-F]{4})/i);
  return m ? MAKERS[m[1].toUpperCase()] || null : null;
}

// Estado real: NVIDIA por BAR1 de nvidia-smi; cualquier marca por el rango de memoria más grande
function measureState({ bar, maxRangeMb } = {}) {
  if (bar) {
    const fb = bar.match(/FB Memory Usage[\s\S]*?Total\s*:\s*(\d+)\s*MiB/i);
    const b1 = bar.match(/BAR1 Memory Usage[\s\S]*?Total\s*:\s*(\d+)\s*MiB/i);
    if (fb && b1) return { on: Number(b1[1]) >= Number(fb[1]) * 0.9, barMb: Number(b1[1]), vramMb: Number(fb[1]) };
  }
  const mb = Number(maxRangeMb);
  if (mb > LEGACY_BAR_MB) return { on: true, barMb: mb, vramMb: null };
  if (mb > 0) return { on: false, barMb: mb, vramMb: null };
  return null;
}

function buildRebarReport({ firmware, gpu = {}, bar, caps = {}, board = {} } = {}) {
  const g = caps.gpu || {};
  const vendor = g.vendor || 'unknown';
  const maker = makerFromPnp(gpu.pnp);
  const state = measureState({ bar, maxRangeMb: gpu.maxRangeMb });
  const items = [];

  // Windows en UEFI (sin CSM)
  const fw = String(firmware || '').toUpperCase();
  const uefi = fw === 'UEFI' ? 'ok' : fw === 'LEGACY' ? 'warn' : 'unknown';
  items.push({ id: 'os', label: 'Windows en modo UEFI', value: fw === 'UEFI' ? 'UEFI' : fw === 'LEGACY' ? 'Legacy (BIOS antigua)' : 'No disponible', status: uefi });

  // Tarjeta de video
  const gpuOk = g.supportsRebar === true ? 'ok' : g.supportsRebar === false ? 'warn' : 'unknown';
  items.push({ id: 'gpu', label: 'Tarjeta de video', value: [gpu.name || g.name || 'No disponible', maker].filter(Boolean).join(' · '), status: gpuOk });

  // VBIOS (firmware de la tarjeta)
  const earlyRtx30 = vendor === 'nvidia' && EARLY_RTX30_RE.test(gpu.name || g.name || '');
  let vbiosStatus = 'unknown';
  if (state?.on) vbiosStatus = 'ok';
  else if (state && earlyRtx30) vbiosStatus = 'warn';
  else if (g.supportsRebar === true && gpu.vbios) vbiosStatus = 'ok';
  items.push({ id: 'vbios', label: 'VBIOS de la tarjeta', value: gpu.vbios || 'No disponible', status: vbiosStatus });

  // Driver (solo NVIDIA informa la versión mínima)
  if (vendor === 'nvidia' && gpu.driver) {
    const v = parseFloat(gpu.driver);
    items.push({ id: 'driver', label: 'Driver de video', value: gpu.driver, status: Number.isFinite(v) ? (v >= NVIDIA_MIN_DRIVER ? 'ok' : 'warn') : 'unknown' });
  }

  // Procesador y placa madre
  const platformBlocked = caps.platform?.isOemLocked || caps.cpu?.supportsRebar === false;
  const boardName = [board.model, board.biosVersion ? `BIOS ${board.biosVersion}` : null].filter(Boolean).join(' · ');
  items.push({
    id: 'board',
    label: 'Procesador y placa madre',
    value: boardName || 'No disponible',
    status: platformBlocked ? 'warn' : caps.cpu?.supportsRebar === true ? 'ok' : 'unknown',
  });

  // Estado final
  let status = 'unknown';
  if (state?.on) status = 'on';
  else if (caps.supportsRebar === false) status = 'unsupported';
  else if (state) status = 'off';

  // Siguiente paso: el primer requisito que falla
  let next = null;
  if (status === 'off') {
    if (uefi === 'warn') {
      next = { kind: 'uefi', text: 'Windows arranca en modo Legacy. Convierte el disco a GPT con «mbr2gpt» y cambia la BIOS a UEFI (haz un respaldo antes).' };
    } else if (items.find((i) => i.id === 'driver')?.status === 'warn') {
      next = { kind: 'driver', text: `Actualiza el driver de NVIDIA a la versión ${NVIDIA_MIN_DRIVER} o más nueva.` };
    } else if (vbiosStatus === 'warn' && maker === 'EVGA') {
      next = {
        kind: 'vbios',
        text: 'EVGA dejó de fabricar tarjetas en 2022 y ya no publica el VBIOS con Resizable BAR. XHANNIZER0 no instala archivos que no sean oficiales.',
        maker,
      };
    } else if (vbiosStatus === 'warn') {
      const tool = vbiosToolFor(maker, gpu.name || g.name);
      next = {
        kind: 'vbios',
        text: `Tu ${gpu.name || 'tarjeta'} pudo salir de fábrica sin soporte en el VBIOS. Actualízalo con la herramienta oficial de ${maker || 'su fabricante'} y después actívalo en la BIOS.`,
        url: (maker && MAKER_SUPPORT_URL[maker]) || NVIDIA_VBIOS_URL,
        maker,
        tool,
      };
    } else {
      next = { kind: 'bios', text: 'En la BIOS activa «Above 4G Decoding» y «Re-Size BAR Support» (requiere arranque UEFI y CSM desactivado).' };
    }
  }

  let reason = null;
  if (status === 'unsupported') {
    if (g.supportsRebar === false) reason = 'Tu tarjeta de video no es compatible con Resizable BAR.';
    else if (caps.platform?.isOemLocked) reason = 'En este equipo el fabricante no permite activarlo.';
    else reason = 'Tu procesador o placa madre no son compatibles con Resizable BAR.';
  }

  return {
    status,
    critical: Boolean(caps.rebarCritical && status === 'off'),
    gpuName: gpu.name || g.name || null,
    maker,
    barMb: state?.barMb ?? null,
    vramMb: state?.vramMb ?? null,
    items,
    next,
    reason,
  };
}

// Consulta en la API de ASUS la última versión del actualizador del chip, con su enlace y su SHA-256.
// `tool` ({ maker, chip }) viene del último Chequeo de PC del proceso principal (nunca de la interfaz).
async function lookupVbiosTool(tool, { fetch: doFetch } = {}) {
  const ref = tool && VBIOS_TOOLS[tool.maker]?.[tool.chip];
  if (!ref) return { ok: false, error: 'Este modelo no está en la lista verificada de XHANNIZER0.' };
  const api = `https://${ASUS_API_HOST}/support/api/product.asmx/GetPDBIOS?website=global&model=${encodeURIComponent(ref.model)}&pdhashedid=&cpu=`;
  let files;
  try {
    const res = await doFetch(api);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    files = (data?.Result?.Obj || []).filter((o) => o?.Name === 'BIOS').flatMap((o) => o.Files || []);
  } catch (err) {
    return { ok: false, error: `No se pudo consultar la web de soporte de ASUS (${err.message}).` };
  }
  // El archivo debe llamarse RTX3070_V4.exe (según el chip) y venir del servidor oficial de descargas
  const nameRe = new RegExp(`^${ref.file}_(V\\d+)\\.exe$`, 'i');
  for (const f of files) {
    const url = String(f?.DownloadUrl?.Global || '');
    if (!isStrictHttpsHostUrl(url, ASUS_HOST)) continue;
    const name = decodeURIComponent(new URL(url).pathname.split('/').pop() || '');
    const m = name.match(nameRe);
    const sha = String(f.Description || '').match(/SHA256:\s*([0-9a-f]{64})/i);
    if (m && sha) return { ok: true, maker: tool.maker, chip: tool.chip, url, file: name, version: m[1].toUpperCase(), sha256: sha[1].toLowerCase() };
  }
  return { ok: false, error: 'ASUS no publica ahora un actualizador con huella SHA-256 para este chip. Descárgalo desde su web.' };
}

// Descarga el actualizador y verifica el SHA-256 que publicó ASUS. `latest` viene de lookupVbiosTool.
async function downloadVbiosTool(latest, { fetch: doFetch, dir = path.join(os.tmpdir(), 'XHANNIZER0_vbios') } = {}) {
  if (!latest?.url || !/^[0-9a-f]{64}$/.test(String(latest.sha256 || '')) || !/^RTX[0-9A-Za-z]+_V\d+\.exe$/i.test(String(latest.file || ''))) {
    return { ok: false, error: 'Este modelo no está en la lista verificada de XHANNIZER0.' };
  }
  if (!isStrictHttpsHostUrl(latest.url, ASUS_HOST)) return { ok: false, error: 'La descarga no viene por HTTPS del servidor oficial de ASUS.' };
  let buf;
  try {
    const res = await doFetch(latest.url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (res.url && !isStrictHttpsHostUrl(res.url, ASUS_HOST)) throw new Error('la redirección salió del servidor oficial de ASUS');
    buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_TOOL_BYTES) throw new Error('el archivo es más grande de lo esperado');
  } catch (err) {
    return { ok: false, error: `No se pudo descargar el actualizador de ASUS (${err.message}).` };
  }
  if (crypto.createHash('sha256').update(buf).digest('hex') !== latest.sha256) {
    return { ok: false, error: 'La huella SHA-256 no coincide con la publicada por ASUS. Se descartó el archivo por seguridad.' };
  }
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, path.basename(latest.file));
  fs.writeFileSync(file, buf);
  return { ok: true, file, version: latest.version };
}

module.exports = { buildRebarReport, lookupVbiosTool, downloadVbiosTool, _internals: { makerFromPnp, measureState, vbiosToolFor, EARLY_RTX30_RE } };
