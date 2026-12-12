// Location-fixed, UTC-based solar clock. No location permissions, network, timezone
// database, weather calls or per-frame astronomical work.
// NOAA fractional-year approximation:
// https://gml.noaa.gov/grad/solcalc/solareqns.PDF
const D=Math.PI/180;
const TAU=Math.PI*2;
export const DEPARTURE_BAY = Object.freeze({latitude:49.210,longitude:-123.983});
const clamp01=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=clamp01((x-a)/(b-a));return t*t*(3-2*t);};

export function solarPosition(epochMs, location=DEPARTURE_BAY) {
  if(!Number.isFinite(epochMs)) throw new RangeError('Invalid solar clock time');
  const date=new Date(epochMs),year=date.getUTCFullYear();
  const start=Date.UTC(year,0,1), days=(Date.UTC(year+1,0,1)-start)/86400000;
  const gamma=TAU/days*((epochMs-start)/86400000-.5);
  const c=Math.cos(gamma),s=Math.sin(gamma), c2=Math.cos(2*gamma),s2=Math.sin(2*gamma);
  const eq=229.18*(.000075+.001868*c-.032077*s-.014615*c2-.040849*s2);
  const decl=.006918-.399912*c+.070257*s-.006758*c2+.000907*s2-.002697*Math.cos(3*gamma)+.00148*Math.sin(3*gamma);
  const utcMinutes=(date.getUTCHours()*60+date.getUTCMinutes()+date.getUTCSeconds()/60+date.getUTCMilliseconds()/60000);
  const solarMinutes=((utcMinutes+eq+4*location.longitude)%1440+1440)%1440;
  const ha=(solarMinutes/4-180)*D, lat=location.latitude*D;
  const east=-Math.cos(decl)*Math.sin(ha);
  const north=Math.cos(lat)*Math.sin(decl)-Math.sin(lat)*Math.cos(decl)*Math.cos(ha);
  const up=Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(ha);
  return {
    elevation:Math.asin(Math.max(-1,Math.min(1,up)))/D,
    azimuth:(Math.atan2(east,north)/D+360)%360,
    // The game's actual geography is +X east, -Z north.
    x:east, y:up, z:-north,
  };
}

export function daylightFactors(elevation) {
  // Twilight gradually fades after the sun has set; no arbitrary clock-hour cut.
  const sky=smooth(-12,8,elevation), sun=smooth(-.833,12,elevation);
  const twilight=smooth(-10,-1,elevation)*(1-smooth(2,16,elevation));
  return {sky,sun,twilight,directionBlend:smooth(-7,.5,elevation),disc:elevation>=-.833,shadows:elevation>=.5};
}

export function createSolarClock(now=Date.now, intervalMs=60000) {
  let previous=null;
  return {sample(){
    const t=now();
    if(!Number.isFinite(t)) return null;
    // Resample after waking or a backward clock correction; no catch-up jobs.
    if(previous!==null && t>=previous && t-previous<intervalMs)return null;
    previous=t;
    const position=solarPosition(t);
    return {...position,...daylightFactors(position.elevation),epochMs:t};
  }};
}

// The water reflection is a second scene rendering. The bay keeps its
// reflection quality near the shore, but distant glints do not need that cadence.
export function reflectionIntervalMs(distanceToShore, sky, touch=false) {
  if(!Number.isFinite(distanceToShore)) distanceToShore=0;
  const near=distanceToShore<220, medium=distanceToShore<650;
  const base=near?(touch?85:58):medium?140:240;
  return sky<.1 ? Math.max(base,near?125:250):base;
}
