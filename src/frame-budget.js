// Budget against the actual drawing buffer, not just the display's scale.
export const pixelRatioFor = (width, height, dpr, touch) =>
  Math.min(dpr || 1, touch ? 1.2 : 1.4, Math.sqrt((touch ? 850000 : 1700000) / Math.max(1, width * height)));

export function createFrameLoop({frame, fps, hidden, getTime, timer, clearTimer}) {
  let running = false, last = null, pending = null, epoch = 0;
  function cancel() {
    ++epoch;
    if (pending !== null) clearTimer(pending);
    pending = null;
  }
  function schedule() {
    if (!running || hidden() || pending !== null) return;
    const ticket = ++epoch;
    // Space submissions out after the work completes. Filling every display
    // callback can drive the renderer into a GPU back-pressure stall.
    pending = timer(() => {
      if (ticket !== epoch) return;
      pending = null;
      if (!running || hidden()) return;
      const now = getTime();
      const dt = Math.min(0.05, Math.max(0, last === null ? 1 / fps() : (now - last) / 1000));
      last = now;
      frame(now, dt);
      schedule();
    }, 1000 / fps());
  }
  return {
    start() { if (running) return; running = true; last = null; schedule(); },
    stop() { running = false; last = null; cancel(); },
    visibilityChanged() { cancel(); last = null; schedule(); },
  };
}
