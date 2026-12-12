import {register} from 'node:module';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const base=new URL('../',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,next){if(s==='three')return {url:${JSON.stringify(base)}+'lib/build/three.module.js',shortCircuit:true};if(s.startsWith('three/addons/'))return {url:${JSON.stringify(base)}+'lib/examples/jsm/'+s.slice(13),shortCircuit:true};return next(s,c)}`),import.meta.url);
const {buildBuildings}=await import('../src/buildings.js');
const {BAPTIST_LAWN,baptistApronAlong}=await import('../src/reference-baptist.js');
const {pointInPoly,distPointToSeg}=await import('../src/util.js');
const {Corridor}=await import('../src/corridor.js');
const {TEX}=await import('../src/textures.js');TEX.siding=TEX.facade=TEX.shingle=null;
const {buildReferenceResidential}=await import('../src/reference-residential.js');
const {buildReferenceUpperStreet}=await import('../src/reference-upper-street.js');
const {buildReferenceLowerStreet}=await import('../src/reference-lower-street.js');
const map=JSON.parse(await readFile(new URL('../data/map.json',import.meta.url)));
const city=JSON.parse(await readFile(new URL('../data/city-buildings.json',import.meta.url)));
const removed=new Set(city.replaces);map.buildings=map.buildings.filter((b,i)=>!removed.has(i)).concat(city.buildings);
const source=JSON.stringify(map.buildings);
globalThis.document={createElement(){return {width:0,height:0,getContext(){return new Proxy({},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)})}}}};
const terrain={nearestRoad(){return null},meshHeight(x,z){return 90+x*.002+z*.003},groundHeight(x,z){return this.meshHeight(x,z)}};
const corridor=new Corridor(map.route,terrain);
const ids=[7037,1308,5875,7100,6905,7064],names=['Legasea','Seaside Place','Departure Bay Baptist Church'];
const selected=map.buildings.filter(b=>ids.includes(b.cityId)||names.includes(b.n));assert.equal(selected.length,9);
const skips=selected.map(b=>b.p[0]);
const result=buildBuildings({...map,buildings:selected},terrain,skips,corridor);
assert.equal(result.count,9,'custom landmarks survive generic clearance rules');
assert.equal(result.group.children.length,9,'one visual replacement per landmark');
for(const b of selected){const x=b.p.reduce((s,p)=>s+p[0],0)/b.p.length,z=b.p.reduce((s,p)=>s+p[1],0)/b.p.length;assert.ok(result.buildingGrid.query(x,z,4).length,'collision polygon retained');}
const baptist=result.group.children.find(o=>o.userData.referenceBaptist);
assert.ok(baptist);
assert.ok(baptist.children.length<=6,'church stays in six material batches');
let roofTriangles=0;
baptist.traverse(o=>{
  if (!o.geometry) return;
  for (const attr of Object.values(o.geometry.attributes)) {
    assert.ok(attr.array.every(Number.isFinite),'all architectural attributes are finite');
  }
  if (o.name==='Baptist roof') {
    roofTriangles=o.geometry.attributes.position.count/3;
    const n=o.geometry.attributes.normal;
    for(let i=0;i<n.count;i++)assert.ok(n.getY(i)>.7,'all roof faces render from above');
  }
});
assert.equal(roofTriangles,8,'two lightweight roof forms');
const churchProjection=corridor.projectExact(-1902.29,-1574.62);
const [nx,nz]=corridor.normalAt(churchProjection.i),[tx,tz]=corridor.tan[churchProjection.i];
const [bx,bz]=corridor.pts[churchProjection.i];
const side=Math.sign(churchProjection.lat);
const hw=corridor.hw[churchProjection.i];
const at=(along,out)=>[bx+tx*along+nx*side*(hw+out),bz+tz*along+nz*side*(hw+out)];
const near=map.buildings.filter(b=>b.p.some(([x,z])=>Math.abs(x-bx)<140&&Math.abs(z-bz)<140));
const clear=([x,z],gap)=>{
  for(const b of near){
    assert.ok(!pointInPoly(b.p,x,z), 'lawn or apron crosses a mapped building');
    for(let i=1;i<b.p.length;i++) {
      const a=b.p[i-1],c=b.p[i];
      assert.ok(distPointToSeg(x,z,...a,...c).d>gap,'no building intersects the lawn perimeter or driveway');
    }
  }
};
clear(at(BAPTIST_LAWN.along,BAPTIST_LAWN.out),BAPTIST_LAWN.radius+.25);
for(let out=-2;out<=BAPTIST_LAWN.out;out+=.5)clear(at(baptistApronAlong(out),out),3.30);

let vertices=0;
const groups=[result.group,buildReferenceResidential(map,corridor,terrain),buildReferenceUpperStreet(map,corridor,terrain),buildReferenceLowerStreet(map,corridor,terrain)];
for(const root of groups)root.traverse(o=>{if(o.geometry){assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));assert.ok(o.geometry.attributes.normal.array.every(Number.isFinite));vertices+=o.geometry.attributes.position.count;}});
assert.equal(JSON.stringify(map.buildings),source,'source polygons and heights unchanged');
assert.ok(groups[1].userData.summary.houses>50,'residential coverage spans middle road');
const neyland=groups[1].userData.details.filter(h=>h.sourceFrame);
assert.deepEqual(neyland.map(h=>[h.cityId,h.sourceFrame]),[[14465,'t02m12.0s_01321.jpg']]);
console.log(JSON.stringify({result:'PASS',landmarks:9,residential:groups[1].userData.summary,vertices,checks:['clearance regression','single replacement','collision retained','finite geometry','immutable source']}));
