import { broadcastMessage } from '../shared/sync.js';

const GPU_PAUSED_STORAGE_KEY = 'atri-bar-gpu-paused';
const GPU_LEADER_LOCK_KEY = 'atri-bar-gpu-leader-v1';
const GPU_LEADER_TTL_MS = 12_000;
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

export function createGpuMonitor(deps, { onSample, onUnavailable, onStateChange }) {
  let started = false;
  let paused = deps.loadStorage(GPU_PAUSED_STORAGE_KEY, '0') === '1';
  let onBattery = false;
  let timer = null;
  let polling = false;
  let failures = 0;

  function enabled() {
    return started && deps.getUserConfig().modules?.gpu !== false;
  }

  function canPoll() {
    return enabled() && !paused && failures < GPU_MAX_FAILURES;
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

  function schedule() {
    clearTimeout(timer);
    if (!canPoll() || polling) return;
    const delay = onBattery ? deps.getUserConfig().gpuBatteryPollSec * 1000 : 3000;
    timer = setTimeout(poll, delay);
  }

  function updatePower(battery) {
    if (!battery) return;
    const next = !battery.isCharging && battery.state !== 'full';
    if (next === onBattery) return;
    onBattery = next;
    if (enabled()) {
      onStateChange();
      schedule();
    }
  }

  function unavailable() {
    failures = GPU_MAX_FAILURES;
    clearTimeout(timer);
    releaseGpuLeaderLease();
    onUnavailable();
  }

  async function poll() {
    const zebarRef = deps.getZebarRef();
    if (polling || !canPoll() || !zebarRef?.shellExec) return;
    if (!claimGpuLeaderLease()) return schedule();
    polling = true;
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
      polling = false;
    }

    // A query may finish after pause, shutdown or a remote failure.
    if (!canPoll()) return;
    if (parsed) {
      failures = 0;
      onSample(parsed);
      broadcastMessage({ type: 'GPU_DATA', barId: deps.barId, data: parsed });
    } else if (++failures >= GPU_MAX_FAILURES) {
      unavailable();
      broadcastMessage({ type: 'GPU_UNAVAILABLE', barId: deps.barId });
      return;
    }
    schedule();
  }

  function start() {
    if (started || deps.getUserConfig().modules?.gpu === false) return;
    started = true;
    if (paused) onStateChange();
    else poll();
  }

  function setPaused(next, remote = false) {
    if (!enabled() || next === paused) return;
    paused = next;
    clearTimeout(timer);
    if (paused) {
      releaseGpuLeaderLease();
    } else {
      failures = 0;
      if (remote) schedule();
      else poll();
    }
    onStateChange();
    if (!remote) {
      deps.saveStorage(GPU_PAUSED_STORAGE_KEY, paused ? '1' : '0');
      broadcastMessage({ type: 'GPU_PAUSED', barId: deps.barId, paused });
    }
  }

  function handleBroadcast(msg) {
    if (!enabled() || msg.barId === deps.barId) return;
    if (msg.type === 'GPU_DATA' && msg.data && !paused) {
      failures = 0;
      onSample(msg.data);
    } else if (msg.type === 'GPU_UNAVAILABLE') {
      unavailable();
    } else if (msg.type === 'GPU_PAUSED') {
      setPaused(Boolean(msg.paused), true);
    }
  }

  function cleanup() {
    started = false;
    clearTimeout(timer);
    releaseGpuLeaderLease();
  }

  return {
    start, cleanup, updatePower, setPaused, handleBroadcast,
    get paused() { return paused; },
    get onBattery() { return onBattery; },
  };
}
