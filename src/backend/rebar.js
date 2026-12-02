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

// Actualizadores oficiales de ASUS (sirven para todos sus modelos del mismo chip; la herramienta revisa la tarjeta).
// Datos de la API de soporte de ASUS (GetPDBIOS), verificados el 2026-12-01.
const ASUS_HOST = 'dlcdnets.asus.com';
const ASUS_BASE = 'https://dlcdnets.asus.com/pub/ASUS/Graphic%20Card/NVIDIA/BIOSUPDATE_TOOL';
const VBIOS_TOOLS = {
  ASUS: {
    '3060 Ti': { version: 'V5', file: 'RTX3060Ti_V5.exe', dir: 'RTX3060Ti', size: 16834616, sha256: '890eef741a4c46b3d8f438877d9d035a39d926086e74c6e107fe938ec504f793' },
    3070: { version: 'V4', file: 'RTX3070_V4.exe', dir: 'RTX3070', size: 22389344, sha256: '9b87b12f5356fee7bcd0e2a0d2ba977e26417fbaec807c8d2298067f18059130' },
    3080: { version: 'V6', file: 'RTX3080_V6.exe', dir: 'RTX3080', size: 16018200, sha256: 'a1e3238b02bc4f5d1d472d1c9e3ea6e1f2f2b9ad95cc7ac8f493d2e1f793d94d' },
    3090: { version: 'V5', file: 'RTX3090_V5.exe', dir: 'RTX3090', size: 14849200, sha256: '7482a72db7ee2175e3ed61dcc90973327b42798b9ebaeb68757842f960d45478' },
  },
};
const MAX_TOOL_BYTES = 64 * 1024 * 1024;

function vbiosToolFor(maker, gpuName) {
  const m = String(gpuName || '').match(EARLY_RTX30_RE);
  if (!m) return null;
  const chip = /Ti/i.test(m[1]) ? '3060 Ti' : m[1];
  const t = VBIOS_TOOLS[maker]?.[chip];
  return t ? { maker, chip, version: t.version, file: t.file, size: t.size, sha256: t.sha256, url: `${ASUS_BASE}/${t.dir}/${t.file}` } : null;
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

// Descarga el actualizador oficial y verifica su SHA-256. `tool` viene del proceso principal (nunca de la interfaz).
async function downloadVbiosTool(tool, { fetch: doFetch, dir = path.join(os.tmpdir(), 'XHANNIZER0_vbios') } = {}) {
  const known = tool && vbiosToolFor(tool.maker, `RTX ${tool.chip}`);
  if (!known || known.url !== tool.url || known.sha256 !== tool.sha256) return { ok: false, error: 'Este modelo no está en la lista verificada de XHANNIZER0.' };
  if (!isStrictHttpsHostUrl(known.url, ASUS_HOST)) return { ok: false, error: 'La descarga no viene por HTTPS del servidor oficial de ASUS.' };
  let buf;
  try {
    const res = await doFetch(known.url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (res.url && !isStrictHttpsHostUrl(res.url, ASUS_HOST)) throw new Error('la redirección salió del servidor oficial de ASUS');
    buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_TOOL_BYTES) throw new Error('el archivo es más grande de lo esperado');
  } catch (err) {
    return { ok: false, error: `No se pudo descargar el actualizador de ASUS (${err.message}).` };
  }
  if (crypto.createHash('sha256').update(buf).digest('hex') !== known.sha256) {
    return { ok: false, error: 'La huella SHA-256 no coincide con la publicada por ASUS. Se descartó el archivo por seguridad.' };
  }
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, known.file);
  fs.writeFileSync(file, buf);
  return { ok: true, file, version: known.version };
}

module.exports = { buildRebarReport, downloadVbiosTool, _internals: { makerFromPnp, measureState, vbiosToolFor, EARLY_RTX30_RE } };
