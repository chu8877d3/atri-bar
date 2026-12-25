import { collectAudioDevices, computeAudioPopoverSize } from './audio-panel.js';
import { broadcastMessage } from './tray-core.js';
import {
  ICONS,
  batteryIcon,
  buildSparkPaths,
  escapeHtml,
  formatDurationMs,
  formatRate,
  getWeatherIcon,
  wifiIcon,
} from './ui-icons.js';

const GPU_DETAIL_STORAGE_KEY = 'minimal-tonal-bar-gpu-detail';
const GPU_PAUSED_STORAGE_KEY = 'atri-bar-gpu-paused';
const MEM_GB_STORAGE_KEY = 'atri-bar-mem-gb';
const NET_VIEW_STORAGE_KEY = 'atri-bar-net-view';
const GPU_LEADER_LOCK_KEY = 'atri-bar-gpu-leader-v1';
const GPU_LEADER_TTL_MS = 12_000;
const SPARK_POINTS = 12;
const SPARK_W = 24;
const SPARK_H = 12;
const GPU_MAX_FAILURES = 3;

export function parseNvidiaLine(rawLine) {
  const line = String(rawLine ?? '').trim();
  if (!line) return null;
  const parts = line.split(',').map(s => s.trim());
  if (parts.length < 4) return null;
  const usage = Number(parts[0]);
  const memUsed = Number(parts[1]);
  const memTotal = Number(parts[2]);
  const temp = Number(parts[3]);
  const name = parts.slice(4).join(', ');
  if (!Number.isFinite(usage)) return null;
  return { usage, memUsed, memTotal, temp, name };
}

export function formatKeyboardLayout(rawLayout) {
  const clean = String(rawLayout ?? '')
    .replace(/\u0000/g, '')
    .trim();
  if (!clean) return { full: '', badge: '' };
  const primary = clean.split(/[-_]/)[0].toUpperCase();
  const badge = primary.length >= 2 && primary.length <= 4 ? primary : clean.slice(0, 3).toUpperCase();
  return { full: clean, badge };
}

function normalizeIpv4Entry(entry) {
  const raw = typeof entry === 'string' ? entry : entry?.address ?? entry?.ip ?? '';
  const stripped = String(raw).split('/')[0].trim();
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(stripped)) return '';
  const parts = stripped.split('.').map(Number);
  if (parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return '';
  return stripped;
}

function pickBestIpv4(list) {
  if (!Array.isArray(list)) return '';
  let fallback = '';
  for (const item of list) {
    const ip = normalizeIpv4Entry(item);
    if (!ip || ip.startsWith('127.') || ip === '0.0.0.0') continue;
    if (!ip.startsWith('169.254.')) return ip;
    if (!fallback) fallback = ip;
  }
  return fallback;
}

export function extractPrimaryIpv4(net) {
  if (!net || typeof net !== 'object') return '';
  const fromDefault = pickBestIpv4(net.defaultInterface?.ipv4Addresses);
  if (fromDefault) return fromDefault;
  const interfaces = Array.isArray(net.interfaces) ? net.interfaces : [];
  let fallback = '';
  for (const iface of interfaces) {
    if (!iface || iface.type === 'loopback') continue;
    const ip = pickBestIpv4(iface.ipv4Addresses);
    if (!ip) continue;
    if (iface.type === 'ethernet' || iface.type === 'wifi') return ip;
    if (!fallback) fallback = ip;
  }
  return fallback;
}

export function nextNetworkView(current, hasIp) {
  const order = hasIp ? ['down', 'both', 'ip'] : ['down', 'both'];
  const idx = order.indexOf(current);
  return order[(idx + 1) % order.length];
}

export function createTelemetryPanel(deps) {
  let showGpuDetail = deps.loadStorage(GPU_DETAIL_STORAGE_KEY, '0') === '1';
  let gpuPaused = deps.loadStorage(GPU_PAUSED_STORAGE_KEY, '0') === '1';
  let showMemGb = (() => {
    const saved = deps.loadStorage(MEM_GB_STORAGE_KEY, '');
    if (saved === '1') return true;
    if (saved === '0') return false;
    return deps.getUserConfig().memoryDisplay === 'gb';
  })();
  let netView = (() => {
    const saved = deps.loadStorage(NET_VIEW_STORAGE_KEY, 'down');
    return saved === 'both' || saved === 'ip' ? saved : 'down';
  })();

  let cpuHistory = [];
  let gpuHistory = [];
  let lastGpuData = null;
  let gpuTimer = null;
  let gpuPolling = false;
  let gpuFailCount = 0;
  let gpuDisabled = false;
  let isOnBatteryPower = false;
  let lastCpuSampleRef = null;

  function syncMemoryDefault(cfg) {
    if (!deps.loadStorage(MEM_GB_STORAGE_KEY, '')) {
      showMemGb = cfg.memoryDisplay === 'gb';
    }
  }

  function isModuleEnabled(key) {
    return deps.getUserConfig().modules?.[key] !== false;
  }

  function renderAudio(output) {
    const el = document.getElementById('mod-audio');
    const dev = output?.audio?.defaultPlaybackDevice;
    if (!isModuleEnabled('audio') || !dev || !Number.isFinite(dev.volume)) {
      el.dataset.sig = '';
      el.classList.add('hidden');
      return;
    }

    const strings = deps.getStrings();
    const vol = Math.max(0, Math.min(100, Math.round(dev.volume)));
    const isMuted = Boolean(dev.isMuted);
    const micDev = output?.audio?.defaultRecordingDevice;
    const hasMic = Boolean(micDev);
    const micMuted = Boolean(micDev?.isMuted);
    const popoverOpen = Boolean(deps.popoverBridge?.isPanelOpen('audio'));
    const sig = `${strings.locale}|${dev.name ?? ''}|${vol}|${isMuted ? 1 : 0}|${hasMic ? 1 : 0}|${micMuted ? 1 : 0}|${popoverOpen ? 1 : 0}`;
    if (el.dataset.sig === sig) return;
    el.dataset.sig = sig;

    let icon = ICONS.volHigh;
    if (isMuted || vol === 0) {
      icon = isMuted ? ICONS.volMute : ICONS.volLow;
    } else if (vol < 35) {
      icon = ICONS.volLow;
    } else if (vol < 70) {
      icon = ICONS.volMid;
    }

    el.className = `module interactive ${isMuted ? 'muted' : 'state-blush'}${popoverOpen ? ' popover-open' : ''}`;
    if (popoverOpen) {
      el.removeAttribute('title');
    } else {
      el.title = strings.audioTip(dev.name, isMuted, vol, micMuted, hasMic);
    }
    const barWidth = isMuted ? 0 : vol;
    const micDot = micMuted ? '<span class="mic-muted-dot" aria-hidden="true"></span>' : '';
    el.innerHTML = `${icon}<span class="vol-track"><span class="vol-fill" style="width:${barWidth}%"></span></span><span class="vol-val">${isMuted ? 'MUTE' : `${vol}%`}</span>${micDot}`;
  }

  function renderNetwork(output) {
    const el = document.getElementById('mod-network');
    const net = output?.network;
    if (!isModuleEnabled('network') || !net) {
      el.dataset.sig = '';
      el.classList.add('hidden');
      return;
    }

    const strings = deps.getStrings();
    const iface = net.defaultInterface;
    const gw = net.defaultGateway;
    const type = iface?.type;
    const nameHint = `${iface?.friendlyName ?? ''} ${iface?.name ?? ''}`.toUpperCase();

    let icon = ICONS.wifiOff;
    let tag = 'OFF';
    let stateClass = 'state-bad';
    const strength = gw?.signalStrength ?? 0;

    if (type === 'ethernet') {
      icon = ICONS.ethernet;
      tag = 'ETH';
      stateClass = 'state-accent';
    } else if (type === 'proprietary_virtual' || type === 'tunnel') {
      icon = ICONS.vpn;
      tag = nameHint.includes('META') || nameHint.includes('CLASH') || nameHint.includes('TUN') ? 'TUN' : 'VPN';
      stateClass = 'state-accent';
    } else if (type === 'wifi') {
      icon = wifiIcon(strength);
      tag = gw?.ssid || `${strength}%`;
      stateClass = strength >= 50 ? 'state-accent' : 'state-warn';
    } else if (iface && type && type !== 'loopback') {
      icon = ICONS.ethernet;
      tag = type === 'wwan' || type === 'wimax' ? 'CELL' : 'NET';
      stateClass = 'state-accent';
    }

    const rxBytes = net.traffic?.received?.bytes ?? 0;
    const txBytes = net.traffic?.transmitted?.bytes ?? 0;
    const rxStr = formatRate(rxBytes);
    const txStr = formatRate(txBytes);
    const ipv4 = extractPrimaryIpv4(net);
    const effectiveView = netView === 'ip' && !ipv4 ? 'down' : netView;
    const downText = rxStr ? `↓${rxStr}` : '↓0K';
    const upText = txStr ? `↑${txStr}` : '↑0K';
    const downClass = rxStr ? 'net-speed' : 'net-speed idle';
    const upClass = txStr ? 'net-speed net-up' : 'net-speed net-up idle';

    const sig = `${strings.locale}|${type ?? ''}|${tag}|${strength}|${effectiveView}|${downText}|${upText}|${ipv4}|${iface?.friendlyName ?? ''}`;
    if (el.dataset.sig === sig) return;
    el.dataset.sig = sig;

    const tipParts = [iface?.friendlyName || iface?.name || type || strings.netNone];
    if (gw?.ssid) tipParts.push(`SSID: ${gw.ssid} (${strength}%)`);
    if (ipv4) tipParts.push(strings.netIp(ipv4));
    if (rxStr) tipParts.push(strings.netDown(rxStr));
    if (txStr) tipParts.push(strings.netUp(txStr));
    tipParts.push(strings.netClickHint);

    let detailHtml = `<span class="${downClass}">${downText}</span>`;
    if (effectiveView === 'both') {
      detailHtml = `<span class="${downClass}">${downText}</span><span class="${upClass}">${upText}</span>`;
    } else if (effectiveView === 'ip' && ipv4) {
      detailHtml = `<span class="net-ip">${escapeHtml(ipv4)}</span>`;
    }

    el.className = `module interactive ${stateClass}`;
    el.title = tipParts.join('\n');
    el.innerHTML = `${icon}<span class="net-tag">${escapeHtml(tag)}</span>${detailHtml}`;
  }

  function renderMemory(output) {
    const el = document.getElementById('mod-memory');
    const mem = output?.memory;
    if (!isModuleEnabled('memory') || !mem || !Number.isFinite(mem.usage)) {
      el.dataset.sig = '';
      el.classList.add('hidden');
      return;
    }

    const strings = deps.getStrings();
    const pct = Math.max(0, Math.min(100, Math.round(mem.usage)));
    const lit = Math.max(1, Math.min(5, Math.round(pct / 20)));
    const state = pct >= 88 ? 'state-bad pulse' : pct >= 74 ? 'state-warn' : '';
    const usedGb = Number.isFinite(mem.usedMemory) ? (mem.usedMemory / 1073741824).toFixed(1) : null;
    const totalGb = Number.isFinite(mem.totalMemory) ? (mem.totalMemory / 1073741824).toFixed(1) : null;
    const displayGb = showMemGb && usedGb !== null;
    const valueText = displayGb ? `${usedGb}G` : `${pct}%`;

    const sig = `${strings.locale}|${pct}|${usedGb ?? ''}|${totalGb ?? ''}|${displayGb ? 1 : 0}`;
    if (el.dataset.sig === sig) return;
    el.dataset.sig = sig;

    el.className = `module interactive ${state}`.trim();
    el.title = strings.memTip(usedGb, totalGb, pct);

    const existingCells = el.querySelectorAll('.seg-cell');
    const valEl = el.querySelector('.mem-val');
    if (existingCells.length === 5 && valEl) {
      existingCells.forEach((cell, idx) => cell.classList.toggle('on', idx < lit));
      valEl.className = `mem-val pct-val${displayGb ? ' gb-val' : ''}`;
      valEl.textContent = valueText;
      return;
    }

    const cells = Array.from({ length: 5 }, (_, idx) => `<span class="seg-cell ${idx < lit ? 'on' : ''}"></span>`).join('');
    el.innerHTML = `<span class="hud-tag">MEM</span><span class="seg-bar" aria-hidden="true">${cells}</span><span class="mem-val pct-val${displayGb ? ' gb-val' : ''}">${valueText}</span>`;
  }

  function renderCpu(output, recordHistory = true) {
    const el = document.getElementById('mod-cpu');
    const cpu = output?.cpu;
    if (!isModuleEnabled('cpu') || !cpu || !Number.isFinite(cpu.usage)) {
      el.classList.add('hidden');
      return;
    }

    const strings = deps.getStrings();
    const pct = Math.max(0, Math.min(100, Math.round(cpu.usage)));
    if (recordHistory) {
      if (cpuHistory.length === 0) {
        cpuHistory = Array.from({ length: SPARK_POINTS }, () => pct);
      } else {
        cpuHistory.push(pct);
        if (cpuHistory.length > SPARK_POINTS) cpuHistory.shift();
      }
    }

    const state = pct >= 85 ? 'state-bad pulse' : pct >= 60 ? 'state-warn' : 'state-accent';
    const { line, area } = buildSparkPaths(cpuHistory, SPARK_W, SPARK_H);

    el.className = `module ${state}`;
    el.title = strings.cpuTip(pct);

    const areaEl = el.querySelector('.spark-area');
    const lineEl = el.querySelector('.spark-line');
    const valEl = el.querySelector('.cpu-val');
    if (areaEl && lineEl && valEl) {
      areaEl.setAttribute('d', area);
      lineEl.setAttribute('d', line);
      valEl.textContent = `${pct}%`;
      return;
    }

    el.innerHTML = `
      <span class="hud-tag">CPU</span>
      <svg class="spark-svg" viewBox="0 0 ${SPARK_W} ${SPARK_H}" aria-hidden="true">
        <path class="spark-area" d="${area}"></path>
        <path class="spark-line" d="${line}"></path>
      </svg>
      <span class="cpu-val pct-val">${pct}%</span>
    `;
  }

  function renderGpu(gpu, recordHistory = true) {
    const el = document.getElementById('mod-gpu');
    if (!isModuleEnabled('gpu') || !gpu || !Number.isFinite(gpu.usage)) {
      el.classList.add('hidden');
      return;
    }

    const strings = deps.getStrings();
    lastGpuData = gpu;
    const pct = Math.max(0, Math.min(100, Math.round(gpu.usage)));
    if (recordHistory) {
      if (gpuHistory.length === 0) {
        gpuHistory = Array.from({ length: SPARK_POINTS }, () => pct);
      } else {
        gpuHistory.push(pct);
        if (gpuHistory.length > SPARK_POINTS) gpuHistory.shift();
      }
    }

    const hot = Number.isFinite(gpu.temp) && gpu.temp >= 86;
    const warm = Number.isFinite(gpu.temp) && gpu.temp >= 78;
    const state = pct >= 90 || hot ? 'state-bad pulse' : pct >= 70 || warm ? 'state-warn' : 'state-blush';
    const { line, area } = buildSparkPaths(gpuHistory, SPARK_W, SPARK_H);

    const tipParts = [gpu.name || 'GPU', strings.gpuLoad(pct)];
    if (Number.isFinite(gpu.memUsed) && Number.isFinite(gpu.memTotal) && gpu.memTotal > 0) {
      tipParts.push(strings.gpuVram((gpu.memUsed / 1024).toFixed(1), (gpu.memTotal / 1024).toFixed(1)));
    }
    if (Number.isFinite(gpu.temp)) tipParts.push(strings.gpuTemp(Math.round(gpu.temp)));
    if (gpuPaused) {
      tipParts.push(strings.gpuPausedHint);
    } else if (isOnBatteryPower) {
      tipParts.push(strings.gpuBatteryHint(deps.getUserConfig().gpuBatteryPollSec));
    } else {
      tipParts.push(strings.gpuLiveHint);
    }

    const extraText = showGpuDetail && Number.isFinite(gpu.temp) ? `${Math.round(gpu.temp)}°` : '';

    el.className = `module interactive ${state}${gpuPaused ? ' gpu-paused' : ''}`;
    el.title = tipParts.join('\n');

    const areaEl = el.querySelector('.spark-area');
    const lineEl = el.querySelector('.spark-line');
    const valEl = el.querySelector('.gpu-val');
    const extraEl = el.querySelector('.gpu-extra');
    if (areaEl && lineEl && valEl && extraEl) {
      areaEl.setAttribute('d', area);
      lineEl.setAttribute('d', line);
      valEl.textContent = `${pct}%`;
      extraEl.textContent = extraText;
      extraEl.classList.toggle('hidden', !extraText);
      return;
    }

    el.innerHTML = `
      <span class="hud-tag">GPU</span>
      <svg class="spark-svg" viewBox="0 0 ${SPARK_W} ${SPARK_H}" aria-hidden="true">
        <path class="spark-area" d="${area}"></path>
        <path class="spark-line" d="${line}"></path>
      </svg>
      <span class="gpu-val pct-val">${pct}%</span>
      <span class="gpu-extra ${extraText ? '' : 'hidden'}">${escapeHtml(extraText)}</span>
    `;
  }

  function claimGpuLeaderLease() {
    try {
      const now = Date.now();
      const raw = window.localStorage.getItem(GPU_LEADER_LOCK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.barId && parsed.barId !== deps.barId && Number(parsed.expiresAt) > now) {
          return false;
        }
      }
      const ttl = Math.max(GPU_LEADER_TTL_MS, (deps.getUserConfig().gpuBatteryPollSec + 5) * 1000);
      window.localStorage.setItem(GPU_LEADER_LOCK_KEY, JSON.stringify({ barId: deps.barId, expiresAt: now + ttl }));
      return true;
    } catch {
      return true;
    }
  }

  function releaseGpuLeaderLease() {
    try {
      const raw = window.localStorage.getItem(GPU_LEADER_LOCK_KEY);
      if (raw && JSON.parse(raw)?.barId === deps.barId) {
        window.localStorage.removeItem(GPU_LEADER_LOCK_KEY);
      }
    } catch {
      // Ignore storage errors.
    }
  }

  function clearGpuDisplay() {
    lastGpuData = null;
    gpuHistory = [];
    const el = document.getElementById('mod-gpu');
    if (el) {
      el.className = 'module interactive hidden';
      el.innerHTML = '';
      el.title = '';
    }
  }

  function scheduleNextGpuPoll() {
    clearTimeout(gpuTimer);
    const zebarRef = deps.getZebarRef();
    if (gpuDisabled || gpuPaused || !zebarRef) return;
    const delayMs = isOnBatteryPower ? deps.getUserConfig().gpuBatteryPollSec * 1000 : 3000;
    gpuTimer = setTimeout(pollGpuOnce, delayMs);
  }

  async function pollGpuOnce() {
    const zebarRef = deps.getZebarRef();
    if (gpuPolling || gpuDisabled || gpuPaused || !zebarRef?.shellExec) return;
    if (!claimGpuLeaderLease()) {
      scheduleNextGpuPoll();
      return;
    }
    gpuPolling = true;
    const queryArgs = [
      '--query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu,name',
      '--format=csv,noheader,nounits',
    ];

    let parsed = null;
    try {
      const res = await zebarRef.shellExec('nvidia-smi', queryArgs);
      const lines = String(res?.stdout ?? '').split(/\r?\n/);
      for (const line of lines) {
        parsed = parseNvidiaLine(line);
        if (parsed) break;
      }
    } catch {
      parsed = null;
    } finally {
      gpuPolling = false;
    }

    if (parsed) {
      gpuFailCount = 0;
      renderGpu(parsed, true);
      broadcastMessage({ type: 'GPU_DATA', barId: deps.barId, data: parsed });
      scheduleNextGpuPoll();
    } else {
      gpuFailCount += 1;
      if (gpuFailCount >= GPU_MAX_FAILURES) {
        gpuDisabled = true;
        clearTimeout(gpuTimer);
        clearGpuDisplay();
        broadcastMessage({ type: 'GPU_UNAVAILABLE', barId: deps.barId });
      } else {
        scheduleNextGpuPoll();
      }
    }
  }

  function renderGpuPausedPlaceholder() {
    const el = document.getElementById('mod-gpu');
    el.className = 'module interactive state-blush gpu-paused';
    el.title = deps.getStrings().gpuPlaceholderTip;
    el.innerHTML = '<span class="hud-tag">GPU</span><span class="gpu-val pct-val">OFF</span>';
  }

  function startGpuMonitor() {
    if (!isModuleEnabled('gpu')) {
      clearGpuDisplay();
      return;
    }
    if (gpuDisabled) return;
    if (gpuPaused) {
      if (lastGpuData) renderGpu(lastGpuData, false);
      else renderGpuPausedPlaceholder();
      return;
    }
    pollGpuOnce();
  }

  function renderBattery(output) {
    const el = document.getElementById('mod-battery');
    const bat = output?.battery;
    if (!isModuleEnabled('battery') || !bat || !Number.isFinite(bat.chargePercent)) {
      el.dataset.sig = '';
      el.classList.add('hidden');
      return;
    }

    const strings = deps.getStrings();
    const pct = Math.round(bat.chargePercent);
    const isCharging = Boolean(bat.isCharging);
    const isFull = bat.state === 'full';

    const nowOnBattery = !isCharging && !isFull;
    if (nowOnBattery !== isOnBatteryPower) {
      isOnBatteryPower = nowOnBattery;
      if (lastGpuData) renderGpu(lastGpuData, false);
      if (!gpuPaused && !gpuDisabled) scheduleNextGpuPoll();
    }

    const sig = `${strings.locale}|${pct}|${isCharging ? 1 : 0}|${bat.state ?? ''}|${bat.chargeTime ?? ''}|${bat.remainingTime ?? ''}|${deps.getTheme()}`;
    if (el.dataset.sig === sig) return;
    el.dataset.sig = sig;

    let state = 'state-accent';
    if (isCharging || isFull) {
      state = 'state-mint';
    } else if (pct <= 20) {
      state = 'state-bad pulse';
    } else if (pct <= 35) {
      state = 'state-warn';
    }

    const tipParts = [strings.batteryPct(pct)];
    if (bat.state) tipParts.push(strings.batteryState(bat.state));
    if (isCharging && bat.chargeTime) tipParts.push(strings.batteryFullIn(formatDurationMs(bat.chargeTime)));
    if (!isCharging && bat.remainingTime) tipParts.push(strings.batteryRemaining(formatDurationMs(bat.remainingTime)));

    el.className = `module ${state}`;
    el.title = tipParts.join('\n');
    el.innerHTML = `<span class="battery-wrap">${batteryIcon(pct, isCharging || isFull, deps.getTheme())}<span class="pct-val">${pct}%</span></span>`;
  }

  function renderWeather(output) {
    const el = document.getElementById('mod-weather');
    const weather = output?.weather;
    if (!isModuleEnabled('weather') || !weather || !Number.isFinite(weather.celsiusTemp)) {
      el.dataset.sig = '';
      el.classList.add('hidden');
      return;
    }

    const strings = deps.getStrings();
    const temp = Math.round(weather.celsiusTemp);
    const sig = `${strings.locale}|${weather.status ?? ''}|${temp}`;
    if (el.dataset.sig === sig) return;
    el.dataset.sig = sig;

    el.className = 'module state-accent';
    el.title = strings.weatherTip(weather.status, temp);
    el.innerHTML = `${getWeatherIcon(weather.status)}<span class="weather-temp">${temp}°C</span>`;
  }

  function renderKeyboard(output) {
    const el = document.getElementById('mod-keyboard');
    if (!el) return;
    const rawLayout = output?.keyboard?.layout;
    if (!isModuleEnabled('keyboard') || !rawLayout) {
      el.dataset.sig = '';
      el.classList.add('hidden');
      return;
    }
    const { full, badge } = formatKeyboardLayout(rawLayout);
    if (!badge) {
      el.dataset.sig = '';
      el.classList.add('hidden');
      return;
    }
    const strings = deps.getStrings();
    const sig = `${strings.locale}|${full}`;
    if (el.dataset.sig === sig) return;
    el.dataset.sig = sig;
    el.className = 'module';
    el.title = strings.keyboardTip(full);
    el.innerHTML = `<span class="hud-tag">${escapeHtml(badge)}</span>`;
  }

  function render(output) {
    renderAudio(output);
    renderNetwork(output);
    renderMemory(output);
    const shouldRecord = output?.cpu && output.cpu !== lastCpuSampleRef;
    if (output?.cpu) lastCpuSampleRef = output.cpu;
    renderCpu(output, shouldRecord);
    renderBattery(output);
    renderWeather(output);
    renderKeyboard(output);
  }

  function renderPreview(previewOutput) {
    cpuHistory = [14, 22, 18, 35, 42, 28, 24, 48, 38, 26, 20, 29];
    lastCpuSampleRef = previewOutput.cpu;
    render(previewOutput);
    gpuHistory = [8, 12, 10, 18, 26, 22, 19, 34, 28, 16, 11, 14];
    renderGpu(
      { usage: 14, memUsed: 3580, memTotal: 12227, temp: 54, name: 'NVIDIA GeForce RTX 5070 Ti Laptop GPU' },
      false,
    );
  }

  function handleBroadcast(msg) {
    if (msg.type === 'GPU_DATA' && msg.barId !== deps.barId && msg.data && !gpuPaused) {
      gpuDisabled = false;
      gpuFailCount = 0;
      renderGpu(msg.data, true);
    } else if (msg.type === 'GPU_UNAVAILABLE' && msg.barId !== deps.barId) {
      gpuDisabled = true;
      clearTimeout(gpuTimer);
      clearGpuDisplay();
    } else if (msg.type === 'GPU_PAUSED' && msg.barId !== deps.barId) {
      gpuPaused = Boolean(msg.paused);
      clearTimeout(gpuTimer);
      if (gpuPaused) {
        if (lastGpuData) renderGpu(lastGpuData, false);
        else renderGpuPausedPlaceholder();
      } else {
        gpuDisabled = false;
        gpuFailCount = 0;
        scheduleNextGpuPoll();
      }
    }
  }

  function bindEvents() {
    const audioEl = document.getElementById('mod-audio');
    audioEl.addEventListener('click', () => {
      deps.popoverBridge?.togglePanel(
        'audio',
        () => audioEl,
        () => {
          const { playback, recording } = collectAudioDevices(deps.getLastOutput()?.audio);
          return computeAudioPopoverSize(playback.length, recording.length);
        },
      );
    });

    audioEl.addEventListener('contextmenu', e => {
      e.preventDefault();
      const audio = deps.getLastOutput()?.audio;
      const dev = audio?.defaultPlaybackDevice;
      if (!audio?.setMute || !dev) return;
      const devId = dev.deviceId ?? dev.id;
      const opts = devId ? { deviceId: devId } : undefined;
      audio.setMute(!dev.isMuted, opts);
    });

    audioEl.addEventListener('auxclick', e => {
      if (e.button !== 1) return;
      const audio = deps.getLastOutput()?.audio;
      const mic = audio?.defaultRecordingDevice;
      if (!audio?.setMute || !mic) return;
      e.preventDefault();
      const nextMuted = !mic.isMuted;
      const devId = mic.deviceId ?? mic.id;
      const opts = devId ? { deviceId: devId } : undefined;
      audio.setMute(nextMuted, opts);
      const strings = deps.getStrings();
      deps.showToast(nextMuted ? strings.micToastMuted : strings.micToastLive);
    });

    deps.popoverBridge?.onStateChange(() => {
      const lastOutput = deps.getLastOutput();
      if (lastOutput) renderAudio(lastOutput);
    });

    audioEl.addEventListener(
      'wheel',
      e => {
        const audio = deps.getLastOutput()?.audio;
        const dev = audio?.defaultPlaybackDevice;
        if (!audio?.setVolume || !dev || !Number.isFinite(dev.volume)) return;
        e.preventDefault();
        const delta = e.deltaY < 0 ? 2 : -2;
        const nextVol = Math.max(0, Math.min(100, Math.round(dev.volume + delta)));
        const opts = dev.deviceId ? { deviceId: dev.deviceId } : undefined;
        audio.setVolume(nextVol, opts);
      },
      { passive: false },
    );

    document.getElementById('mod-network').addEventListener('click', () => {
      const lastOutput = deps.getLastOutput();
      const hasIp = Boolean(extractPrimaryIpv4(lastOutput?.network));
      netView = nextNetworkView(netView, hasIp);
      deps.saveStorage(NET_VIEW_STORAGE_KEY, netView);
      if (lastOutput) renderNetwork(lastOutput);
    });

    document.getElementById('mod-memory').addEventListener('click', () => {
      showMemGb = !showMemGb;
      deps.saveStorage(MEM_GB_STORAGE_KEY, showMemGb ? '1' : '0');
      const lastOutput = deps.getLastOutput();
      if (lastOutput) renderMemory(lastOutput);
    });

    const gpuEl = document.getElementById('mod-gpu');
    gpuEl.addEventListener('click', () => {
      showGpuDetail = !showGpuDetail;
      deps.saveStorage(GPU_DETAIL_STORAGE_KEY, showGpuDetail ? '1' : '0');
      if (lastGpuData) renderGpu(lastGpuData, false);
    });
    gpuEl.addEventListener('contextmenu', e => {
      e.preventDefault();
      gpuPaused = !gpuPaused;
      deps.saveStorage(GPU_PAUSED_STORAGE_KEY, gpuPaused ? '1' : '0');
      clearTimeout(gpuTimer);
      if (!gpuPaused) {
        gpuFailCount = 0;
        gpuDisabled = false;
        pollGpuOnce();
      } else if (lastGpuData) {
        renderGpu(lastGpuData, false);
      } else {
        renderGpuPausedPlaceholder();
      }
      broadcastMessage({ type: 'GPU_PAUSED', barId: deps.barId, paused: gpuPaused });
      const strings = deps.getStrings();
      deps.showToast(gpuPaused ? strings.gpuToastPaused : strings.gpuToastLive);
    });
  }

  function cleanup() {
    clearTimeout(gpuTimer);
    releaseGpuLeaderLease();
  }

  return {
    render,
    renderBattery,
    renderPreview,
    startGpuMonitor,
    syncMemoryDefault,
    handleBroadcast,
    bindEvents,
    cleanup,
  };
}
