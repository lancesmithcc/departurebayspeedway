// Compare route-wide visual budgets using exactly the same game inputs and geometry.
import {register} from 'node:module';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base=new URL('../',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,next){
 if(s==='three')return {url:${JSON.stringify(base)}+'lib/build/three.module.js',shortCircuit:true};
 if(s.startsWith('three/addons/'))return {url:${JSON.stringify(base)}+'lib/examples/jsm/'+s.slice(13),shortCircuit:true};
 return next(s,c);
}`),import.meta.url);
const {buildBuildings}=await import('../src/buildings.js');
const {Corridor}=await import('../src/corridor.js');
const {TEX}=await import('../src/textures.js');
TEX.siding=TEX.facade=TEX.shingle=null;
globalThis.document={createElement(){return {width:0,height:0,getContext(){return new Proxy({},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)})}}}};
const map=JSON.parse(await readFile(new URL('../data/map.json',import.meta.url)));
const city=JSON.parse(await readFile(new URL('../data/city-buildings.json',import.meta.url)));
const removed=new Set(city.replaces);map.buildings=map.buildings.filter((b,i)=>!removed.has(i)).concat(city.buildings);
const source=JSON.stringify(map.buildings);
const terrain={nearestRoad(){return null},meshHeight(x,z){return 90+x*.002+z*.003},groundHeight(x,z){return this.meshHeight(x,z)}};
const corridor=new Corridor(map.route,terrain);
const skips=[map.circleK,map.fuelStation?.p,map.sevenEleven?.p,[-2360,-1410],[-966.58,-1270.75]].filter(Boolean);
const full=buildBuildings(map,terrain,skips,corridor,{detailDistance:Infinity});
const tiered=buildBuildings(map,terrain,skips,corridor);
function stats(root){
 let meshes=0,triangles=0,shadowTriangles=0,distant=0;
 root.traverse(o=>{
  if(!o.isMesh)return;meshes++;
  const n=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
  assert.ok(Number.isInteger(n)&&n>0);triangles+=n;
  if(o.castShadow)shadowTriangles+=n;
  if(o.name==='Mapped distant building silhouettes'){
   distant++;assert.ok(o.material.isMeshLambertMaterial&&!o.material.map&&!o.castShadow&&!o.receiveShadow);
  }
  for(const attr of Object.values(o.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
 });
 return {meshes,triangles,shadowTriangles,distant};
}
const before=stats(full.group),after=stats(tiered.group);
assert.equal(full.count,tiered.count);assert.equal(full.backdropCount,0);
assert.ok(tiered.backdropCount>0);
assert.ok(after.triangles<before.triangles&&after.shadowTriangles<before.shadowTriangles);
assert.ok(after.meshes<=before.meshes+16);
assert.equal(JSON.stringify(map.buildings),source);
for(const b of map.buildings){
 const x=b.p.reduce((s,p)=>s+p[0],0)/b.p.length,z=b.p.reduce((s,p)=>s+p[1],0)/b.p.length;
 assert.deepEqual(tiered.buildingGrid.query(x,z,4),full.buildingGrid.query(x,z,4),'collision records unchanged');
}
console.log(JSON.stringify({result:'PASS',mappedBuildings:tiered.count,backgroundBuildings:tiered.backdropCount,before,after}));
