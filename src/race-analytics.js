const PROPERTY = 'G-HR9RQXCV2F';
const HOST = 'departurebayspeedway.scroggygames.com';
const TEST_FLAGS = ['demo', 'debug', 'school', 'inspect', 'audit', 'analytics_off'];

export function liveAnalyticsSend(win) {
  if (!win || win.location.hostname !== HOST) return null;
  const params = new URLSearchParams(win.location.search);
  if (TEST_FLAGS.some(key => params.has(key))) return null;
  return (name, params) => {
    if (win['ga-disable-' + PROPERTY] || win.navigator?.globalPrivacyControl || win.navigator?.doNotTrack === '1') return;
    if (typeof win.gtag === 'function') win.gtag('event', name, { ...params, send_to: PROPERTY });
  };
}

// Pure, bounded per-page state. Never includes a name, score, session token,
// keypress, player ID, location, free-form value or frame-by-frame signal.
export class RaceAnalytics {
  constructor(send) {
    this.send = send;
    this.racing = false;
    this.finishedBefore = false;
    this.gates = 0;
    this.seconds = 0;
    this.milestones = 0;
  }
  emit(name, params = {}) {
    try { this.send?.(name, params); } catch { /* analytics never blocks play */ }
  }
  start() {
    if (this.racing) return;
    this.racing = true;
    this.gates = this.seconds = this.milestones = 0;
    this.emit('speedway_race_start');
    if (this.finishedBefore) {
      this.finishedBefore = false;
      this.emit('speedway_race_replay');
    }
  }
  checkpoint(n) {
    if (!this.racing || !Number.isInteger(n) || n < 1 || n > 8 || (this.gates & (1 << (n - 1)))) return;
    this.gates |= 1 << (n - 1);
    // Fixed event names are visible in ordinary GA event reports without
    // a custom dimension. The named milestone impressions are bounded to 8 per run.
    this.emit('speedway_checkpoint_' + n);
  }
  advance(dt, moving) {
    if (!this.racing || !moving || !Number.isFinite(dt) || dt <= 0 || this.milestones === 3) return;
    this.seconds += Math.min(dt, 0.05);
    if (!(this.milestones & 1) && this.seconds >= 30) {
      this.milestones |= 1;
      this.emit('speedway_ride_30s');
    }
    if (!(this.milestones & 2) && this.seconds >= 120) {
      this.milestones |= 2;
      this.emit('speedway_ride_120s');
    }
  }
  leave() { this.racing = false; }
  finish() {
    if (!this.racing) return;
    this.racing = false;
    this.finishedBefore = true;
    this.emit('speedway_race_finish');
  }
}
