import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import { solarPosition, daylightFactors, createSolarClock, reflectionIntervalMs } from '../src/solar-time.js';
const at=s=>solarPosition(Date.parse(s));
const near=(a,b,tol)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
const winter=at('2026-12-21T20:10Z'),summer=at('2026-06-21T20:15Z');
near(winter.elevation,17.36,.6);near(summer.elevation,64.24,.6);
near(winter.azimuth,180,3);near(summer.azimuth,180,3);
assert.ok(winter.z>0&&summer.z>0,'noon sun south (+Z)');
// Sunrise and sunset cross at the real season-dependent UTC times.
for(const [before,after,rising] of [
 ['2026-12-21T16:06Z','2026-12-21T16:15Z',true],
 ['2026-12-22T00:15Z','2026-12-22T00:25Z',false],
 ['2026-06-21T12:05Z','2026-06-21T12:15Z',true],
 ['2026-06-22T04:20Z','2026-06-22T04:30Z',false],
]){
 const a=at(before),b=at(after);
 assert.equal(daylightFactors(a.elevation).disc,!rising);
 assert.equal(daylightFactors(b.elevation).disc,rising);
 assert.equal(a.x>0,rising);
}
assert.ok(at('2026-12-21T08:00Z').elevation<-50);
assert.deepEqual(daylightFactors(-40),{sky:0,sun:0,twilight:0,directionBlend:0,disc:false,shadows:false});
assert.equal(daylightFactors(10).shadows,true);
assert.equal(daylightFactors(-1).shadows,false);
for(let e=-90;e<90;e+=.25){const a=daylightFactors(e),b=daylightFactors(e+.25);assert.ok(b.sky>=a.sky&&b.sun>=a.sun);}
for(const y of [2026,2028])for(let m=0;m<12;m++)for(let h=0;h<24;h++){
 const p=solarPosition(Date.UTC(y,m,15,h));
 near(Math.hypot(p.x,p.y,p.z),1,1e-10);
 assert.ok(p.elevation>=-90&&p.elevation<=90&&p.azimuth>=0&&p.azimuth<360);
}
let clock=Date.parse('2026-12-21T20:10Z'),calls=0;
const timer=createSolarClock(()=>{calls++;return clock;});
assert.ok(timer.sample().shadows);
clock+=59999;assert.equal(timer.sample(),null);
clock++;assert.ok(timer.sample());
clock=Date.parse('2026-12-22T08:00Z');assert.equal(timer.sample().shadows,false);
clock-=720000;assert.ok(timer.sample(),'backward wall clock changes resample immediately');
assert.equal(calls,5);
assert.equal(reflectionIntervalMs(0,1),58);
assert.equal(reflectionIntervalMs(0,1,true),85);
assert.ok(reflectionIntervalMs(1000,1)>reflectionIntervalMs(0,1));
assert.ok(reflectionIntervalMs(0,0)>reflectionIntervalMs(0,1));
// Same real instant in different player time zones, even if the client ships
// an old Vancouver tz database. Nanaimo's civil-time rules cannot shift the sun.
const reference=('2026-12-12T20:09Z');
near(at(reference).elevation,17.8,.3);
near(at('2026-12-12T16:01Z').elevation,-.833,.3);
near(at('2026-12-13T00:17Z').elevation,-.833,.3);
const solarUrl=new URL('../src/solar-time.js',import.meta.url).href;
const instants=['2026-12-12T16:01Z',reference,'2026-12-13T00:17Z'];
const child=`import {solarPosition} from ${JSON.stringify(solarUrl)};console.log(JSON.stringify(${JSON.stringify(instants)}.map(t=>solarPosition(Date.parse(t)))));`;
const zoneSample=TZ=>execFileSync(process.execPath,['--input-type=module','-e',child],{env:{...process.env,TZ},encoding:'utf8'});
const utc=zoneSample('UTC');
for(const tz of ['America/Vancouver','America/Los_Angeles','Asia/Tokyo'])assert.equal(zoneSample(tz),utc);
console.log('PASS real UTC solar position, winter/summer rise-set, map directions, monotonic twilight, leap year, throttled updates, reflection budget and timezone invariance');
