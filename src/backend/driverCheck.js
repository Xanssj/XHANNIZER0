'use strict';

// Versiones de drivers EN VIVO: en lugar de números escritos a mano en el código (que quedan
// viejos), se pregunta a Windows Update qué driver WHQL más nuevo existe para el Hardware ID
// exacto de cada componente. Solo consulta: no descarga ni instala nada y no pide admin.

const { runPowerShell, psData } = require('./powershell');

// targets: [{ id, instanceIds: [], scope: 'system-pci' | 'storage-pci' | null }]
// Devuelve { ok, byId: { [id]: [{ title, version, date, provider }] } } o { ok: false }
async function checkDriverUpdates(targets) {
  const input = (targets || []).map((t) => ({
    id: String(t.id),
    instanceIds: (t.instanceIds || []).map(String),
    scope: t.scope || '',
  }));
  if (!input.length) return { ok: true, byId: {} };

  const ps = `
$ErrorActionPreference = 'Stop'
$targets = @(${psData(input)})
$map = @{}
foreach ($t in $targets) {
  $ids = @($t.instanceIds)
  if ($t.scope -eq 'system-pci') {
    $ids += @(Get-PnpDevice -PresentOnly -Class System -ErrorAction SilentlyContinue | Where-Object { $_.InstanceId -like 'PCI\\*' } | ForEach-Object { $_.InstanceId })
  } elseif ($t.scope -eq 'storage-pci') {
    $ids += @(Get-PnpDevice -PresentOnly -ErrorAction SilentlyContinue | Where-Object { $_.InstanceId -like 'PCI\\*' -and $_.Class -in @('SCSIAdapter','HDC') } | ForEach-Object { $_.InstanceId })
  }
  foreach ($i in ($ids | Where-Object { $_ } | Select-Object -Unique)) {
    $hw = (Get-PnpDeviceProperty -InstanceId $i -KeyName 'DEVPKEY_Device_HardwareIds' -ErrorAction SilentlyContinue).Data
    foreach ($h in @($hw)) { if ($h) { $k = ([string]$h).ToLower(); if (-not $map.ContainsKey($k)) { $map[$k] = @() }; $map[$k] += $t.id } }
  }
}
$res = (New-Object -ComObject Microsoft.Update.Session).CreateUpdateSearcher().Search("IsInstalled=0 and Type='Driver'")
$out = foreach ($u in $res.Updates) {
  $k = ([string]$u.DriverHardwareID).ToLower()
  if ($k -and $map.ContainsKey($k)) {
    foreach ($owner in ($map[$k] | Select-Object -Unique)) {
      [pscustomobject]@{ owner = $owner; title = [string]$u.Title; provider = [string]$u.DriverProvider; date = $(if ($u.DriverVerDate) { ([datetime]$u.DriverVerDate).ToString('yyyy-MM-dd') } else { '' }) }
    }
  }
}
ConvertTo-Json -InputObject @($out) -Compress`;

  const r = await runPowerShell(ps, 180000);
  if (!r.ok) return { ok: false };
  let list;
  try {
    list = JSON.parse(r.stdout || '[]');
    if (!Array.isArray(list)) list = [list];
  } catch {
    return { ok: false };
  }
  const byId = {};
  for (const m of list) {
    if (!m?.owner) continue;
    const version = (String(m.title).match(/(\d+\.\d+\.\d+\.\d+)/) || [])[1] || null;
    (byId[m.owner] = byId[m.owner] || []).push({ title: m.title, version, date: m.date || null, provider: m.provider || null });
  }
  return { ok: true, byId };
}

// NVIDIA publica sus drivers Game Ready semanas antes que Windows Update. Este es el mismo
// servicio público que usa NVIDIA App: responde el último driver WHQL por Device ID de la GPU.
const NVIDIA_LOOKUP = 'https://gfwsl.geforce.com/nvidia_web_services/controller.gfeclientcontent.NG.php/com.nvidia.services.GFEClientContent_NG.getDispDrvrByDevid/';

function nvidiaDeviceId(instanceIds) {
  for (const id of instanceIds || []) {
    const m = String(id).match(/VEN_10DE&DEV_([0-9A-F]{4})/i);
    if (m) return m[1].toUpperCase();
  }
  return null;
}

// Compara versiones NVIDIA visibles («621.47»): true si `latest` es más nueva que `installed`.
function isNewerNvidiaVersion(latest, installed) {
  const a = String(latest || '').match(/^(\d+)\.(\d{2})$/);
  const b = String(installed || '').match(/^(\d+)\.(\d{2})$/);
  if (!a || !b) return false;
  return Number(a[1]) !== Number(b[1]) ? Number(a[1]) > Number(b[1]) : Number(a[2]) > Number(b[2]);
}

// Devuelve { version, date, title } o null si no hay respuesta válida (sin conexión, GPU sin soporte).
async function checkNvidiaLatest(deviceId, fetchJson) {
  if (!/^[0-9A-F]{4}$/.test(String(deviceId || ''))) return null;
  const params = {
    dIDa: [`${deviceId}_10DE`], osC: '10.0', osB: '19041', is6: '1', lg: '1033', iLp: '1',
    prvMd: '0', gcV: '3.28.0.417', gIsB: '0', dch: '1', upCRD: '0', isCRD: '0',
  };
  const data = await fetchJson(NVIDIA_LOOKUP + encodeURIComponent(JSON.stringify(params)), 8000);
  const d = data?.DriverAttributes;
  if (!d || !/^\d{3,4}\.\d{2}$/.test(String(d.Version || ''))) return null;
  let title = 'GeForce Game Ready Driver';
  try { title = decodeURIComponent(d.Name || title); } catch { /* nombre con % inválido */ }
  return { version: String(d.Version), date: String(d.ReleaseDateTime || '').slice(0, 10) || null, title };
}

module.exports = { checkDriverUpdates, checkNvidiaLatest, nvidiaDeviceId, isNewerNvidiaVersion };
