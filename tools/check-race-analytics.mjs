import assert from 'node:assert/strict';
import { RaceAnalytics, liveAnalyticsSend } from '../src/race-analytics.js';
const out=[];
const a=new RaceAnalytics((n,p)=>out.push({n,p}));
a.checkpoint(1);a.finish();
a.start();a.start();a.checkpoint(1);a.checkpoint(1);a.checkpoint(99);a.checkpoint(8);
for(let i=0;i<20;i++)a.advance(20,true); // cannot accrue time from huge paused intervals
for(let i=0;i<10000;i++)a.advance(.05,false);
assert.equal(out.length,3);
for(let i=0;i<2440;i++) a.advance(.05,true);
a.finish();a.finish();a.start();a.leave();a.start();
assert.deepEqual(out.map(e=>e.n),['speedway_race_start','speedway_checkpoint_1','speedway_checkpoint_8','speedway_ride_30s','speedway_ride_120s','speedway_race_finish','speedway_race_start','speedway_race_replay','speedway_race_start']);
assert.ok(out.every(x=>Object.keys(x.p).length===0));
const v={location:{hostname:'departurebayspeedway.scroggygames.com',search:''},navigator:{},gtag(...args){out.push(args);}};
liveAnalyticsSend(v)('speedway_race_start',{});
assert.deepEqual(out.at(-1),['event','speedway_race_start',{send_to:'G-HR9RQXCV2F'}]);
v.navigator.globalPrivacyControl=true;const n=out.length;
liveAnalyticsSend(v)('speedway_race_start',{});
assert.equal(out.length,n);
for(const q of ['?demo=1','?inspect=route','?analytics_off=1']) {v.location.search=q; assert.equal(liveAnalyticsSend(v),null);}
v.location.search='';v.location.hostname='localhost';assert.equal(liveAnalyticsSend(v),null);
const safe=new RaceAnalytics(()=>{throw Error('unavailable');}); assert.doesNotThrow(()=>safe.start());
console.log('PASS real-play event lifecycle, repeat and paused time guards, no offsite/debug events, privacy opt-out');
