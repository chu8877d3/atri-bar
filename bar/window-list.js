export function collectWindows(node, list = []) {
  if (!node) return list;
  if (node.type === 'window') {
    list.push(node);
    return list;
  }
  for (const child of node.children ?? []) {
    collectWindows(child, list);
  }
  return list;
}

export function computeIslandPush(leftEnd, gap, centerStart, centerWidth, rightStart) {
  const center = centerWidth > 0 ? Math.max(0, leftEnd + gap - centerStart) : 0;
  const end = centerWidth > 0 ? centerStart + centerWidth + center : leftEnd;
  return { center, right: Math.max(0, end + gap - rightStart) };
}

export function createWindowScroller(list, frames = window) {
  let frame = null;
  let target = null;
  let position = 0;
  let lastTime = 0;

  function stop() {
    if (frame !== null) frames.cancelAnimationFrame(frame);
    frame = null;
    target = null;
  }

  function clamp(value) {
    return Math.max(0, Math.min(list.scrollWidth - list.clientWidth, value));
  }

  function step(now) {
    frame = null;
    const dt = Math.min(48, Math.max(1, now - lastTime));
    lastTime = now;
    // Keep subpixel progress even when WebView rounds each scrollLeft write.
    target = clamp(target);
    position = clamp(position);
    const diff = target - position;
    if (Math.abs(diff) < 1.2) {
      list.scrollLeft = target;
      stop();
      return;
    }
    const eased = Math.abs(diff) * (1 - Math.exp(-dt * 0.0115));
    const distance = Math.min(Math.abs(diff), dt * 0.42, Math.max(dt * 0.06, eased));
    position += Math.sign(diff) * distance;
    list.scrollLeft = position;
    frame = frames.requestAnimationFrame(step);
  }

  function scrollTo(value) {
    target = clamp(value);
    if (Math.abs(target - list.scrollLeft) < 1.2) {
      list.scrollLeft = target;
      stop();
    } else if (frame === null) {
      position = list.scrollLeft;
      lastTime = frames.performance.now();
      frame = frames.requestAnimationFrame(step);
    }
  }

  function wheel(delta) {
    const next = (target ?? list.scrollLeft) + delta * 0.55;
    scrollTo(Math.max(list.scrollLeft - 160, Math.min(list.scrollLeft + 160, next)));
  }

  return { stop, scrollTo, wheel };
}
