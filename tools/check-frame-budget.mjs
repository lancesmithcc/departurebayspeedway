import assert from 'node:assert/strict';
import { createFrameLoop, pixelRatioFor } from '../src/frame-budget.js';

let now = 0, active = true, next = 0, rate = 60;
const timers = new Map(), frames = [];
const loop = createFrameLoop({
  frame: (t, dt) => { frames.push({ t, dt }); now+=5; },
  hidden: () => !active, fps: () => rate, getTime: () => now,
  timer: (cb, delay) => (timers.set(++next, { cb, at: now + delay }), next),
  clearTimer: id => timers.delete(id),
});
function runNext() {
  const [id,task] = [...timers][0];
  timers.delete(id); now=task.at; task.cb();
}
loop.start(); loop.start(); assert.equal(timers.size,1);
runNext(); runNext(); assert.ok(frames[1].t-frames[0].t>=1000/60+4.99);
rate=30;
runNext(); runNext(); assert.ok(frames[3].t-frames[2].t>=1000/30+4.99);
const stale=[...timers.values()][0].cb, before=frames.length;
active=false;loop.visibilityChanged();stale();now+=20000;
assert.equal(timers.size,0);assert.equal(frames.length,before);
active=true;loop.visibilityChanged(); runNext();
assert.equal(frames.length,before+1); assert.ok(frames.at(-1).dt<=.05);
loop.stop();assert.equal(timers.size,0);
assert.equal(pixelRatioFor(800,600,2,false),1.4);
assert.equal(pixelRatioFor(800,600,3,true),1.2);
for(const [w,h,dpr,touch] of [[3000,1600,2,false],[1520,900,3,true]]){
  assert.ok(pixelRatioFor(w,h,dpr,touch)**2*w*h<=(touch?850000:1700000)+1);
}
console.log('PASS frame pacing, idle cadence, hidden cancellation, resume clamp and pixel budgets');
