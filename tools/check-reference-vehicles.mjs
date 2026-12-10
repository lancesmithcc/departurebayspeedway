import {register} from 'node:module';import assert from 'node:assert/strict';
const base=new URL('../',import.meta.url).href;register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,next){if(s==='three')return {url:${JSON.stringify(base)}+'lib/build/three.module.js',shortCircuit:true};if(s.startsWith('three/addons/'))return {url:${JSON.stringify(base)}+'lib/examples/jsm/'+s.slice(13),shortCircuit:true};return next(s,c)}`),import.meta.url);
globalThis.document={createElement(){return {width:0,height:0,getContext(){return new Proxy({},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)})}}}};
const THREE=await import('three');const {buildReferenceVehicle}=await import('../src/traffic-models.js');const {Traffic}=await import('../src/traffic.js');
const summaries={};for(const type of ['bus','cybertruck','rcmp']){const parts=buildReferenceVehicle(type),box=new THREE.Box3();let vertices=0;for(const p of parts){const g=p.geometry;for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite),`${type} finite attributes`);g.computeBoundingBox();box.union(g.boundingBox);vertices+=g.attributes.position.count;}assert.ok(Math.abs(box.min.y)<1e-6,`${type} tyres grounded`);assert.ok(parts.length<=6);summaries[type]={drawCalls:parts.length,vertices,bounds:box.getSize(new THREE.Vector3()).toArray()};}
const terrain={roadDeck(){return {d:0,hw:4,y:.05}},meshHeight(){return 0}};
const map={roads:[{n:'Departure Bay Road',w:8,c:'secondary',p:[[0,0],[0,-2000]],e:[0,0],cum:[0,2000]}]};
const traffic=new Traffic(new THREE.Scene(),map,terrain);
for(const [type,count] of [['bus',4],['cybertruck',2],['rcmp',2]]){const cars=traffic.cars.filter(c=>c.type===type);assert.equal(cars.length,count);for(const inst of traffic.meshes[type].instances){const col=new THREE.Color();inst.getColorAt(0,col);assert.equal(col.getHex(),0xffffff);}}
const bus=traffic.cars.find(c=>c.type==='bus');Object.assign(bus,{active:true,x:0,y:0,z:0,dx:0,dz:-1,v:0,heading:0});
const player={pos:new THREE.Vector3(0,0,-6.15),heading:0,v:15,shake:0};assert.equal(traffic.checkPlayer(player,true)?.type,'crash','bus nose collision');player.pos.set(1.7,0,0);assert.equal(traffic.checkPlayer(player,true)?.type,'crash','bus flank collision');player.pos.set(2.1,0,0);assert.equal(traffic.checkPlayer(player,true),null,'clear of bus flank');
traffic.writeMatrices();const matrix=new THREE.Matrix4();for(const inst of traffic.meshes.bus.instances){inst.getMatrixAt(bus.drawSlot,matrix);assert.ok(matrix.elements.every(Number.isFinite));assert.equal(inst.count,1);}console.log(JSON.stringify({result:'PASS',vehicles:summaries,checks:['ground contact','finite geometry','draw budget','fleet counts','untinted livery','bus nose and flank collisions','shared instance transforms']}));

const buses=traffic.cars.filter(c=>c.type==='bus');
if(buses.length>1){
  const first=buses[0],last=buses.at(-1);
  for(const c of buses)c.active=false;
  last.active=true;last.x=31;last.z=45;last.ySmooth=1.2;last.heading=0;last.hideFrames=0;
  traffic.writeMatrices();
  assert.equal(last.drawSlot,0);assert.equal(last.slot,buses.length-1);
  const painted=traffic.meshes.bus.instances[0];
  assert.equal(painted.count,1);painted.getMatrixAt(0,matrix);assert.equal(matrix.elements[12],31);
  first.active=true;first.x=4;first.z=7;first.ySmooth=1.2;first.heading=0;first.hideFrames=0;
  traffic.writeMatrices();assert.equal(last.drawSlot,1);assert.equal(painted.count,2);
  const tint=new THREE.Color();painted.getColorAt(1,tint);assert.equal(tint.getHex(),0xffffff);
  first.hideFrames=1;traffic.writeMatrices();assert.equal(first.drawSlot,-1);assert.equal(last.drawSlot,0);assert.equal(painted.count,1);
}
console.log('PASS traffic uses active draw slots without changing logical slots or livery');
