import {register} from 'node:module';
import assert from 'node:assert/strict';
const base=new URL('../',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,next){if(s==='three')return {url:'${base}lib/build/three.module.js',shortCircuit:true};return next(s,c)}`),import.meta.url);
const THREE=await import('three');
const {tileStaticInstances,tileRouteDetailInstances}=await import('../src/static-instances.js');
const geometry=new THREE.BoxGeometry(), material=new THREE.MeshStandardMaterial();
const source=new THREE.InstancedMesh(geometry,material,5), m=new THREE.Matrix4();
let geomDisposals=0,matDisposals=0;
geometry.addEventListener('dispose',()=>geomDisposals++);
material.addEventListener('dispose',()=>matDisposals++);
source.count=4; source.castShadow=true;
for (const [i,x] of [-101,-100,-1,2].entries()) {
  source.setMatrixAt(i,m.makeTranslation(x,0,0));
  source.setColorAt(i,new THREE.Color(.2*i,.1,1));
}
const tiles=tileStaticInstances(source,100);
assert.deepEqual(tiles.children.map(t=>t.count),[1,2,1]);
assert.ok(tiles.children.every(t=>t.geometry===geometry&&t.material===material&&t.frustumCulled&&t.castShadow&&t.boundingSphere));
const positions=[], colors=[];
for(const t of tiles.children)for(let i=0;i<t.count;i++){
  t.getMatrixAt(i,m);positions.push(m.elements[12]);
  colors.push(t.getColorAt(i,new THREE.Color())?.r??t.instanceColor.getX(i));
}
assert.deepEqual(positions,[-101,-100,-1,2]);
assert.ok(colors.every((v,i)=>Math.abs(v-.2*i)<1e-6));
assert.equal(geomDisposals,0);assert.equal(matDisposals,0);
console.log('PASS static tiles preserve every active matrix, tint, mesh materials and shadows');

const full = new THREE.InstancedMesh(new THREE.BoxGeometry(1,2,1,5,5,5),material,4);
full.castShadow=true;full.receiveShadow=true;
const originals=[];
for(let i=0;i<4;i++){
 const transform=new THREE.Matrix4().compose(new THREE.Vector3( [0,200,-220,20][i],i,4),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),i),new THREE.Vector3(i+1,2,3));
 full.setMatrixAt(i,transform);full.setColorAt(i,new THREE.Color(i*.1,.2,.3));originals.push(transform.elements.map(Math.fround));
}
const low=new THREE.BoxGeometry(),lowMat=new THREE.MeshLambertMaterial({vertexColors:true});
const split=tileRouteDetailInstances(full,100,'Trees',(x,z)=>Math.abs(x)>185,low,lowMat);
assert.deepEqual(split.userData.detailCounts,{near:2,far:2});
const seen=[];
split.traverse(t=>{
 if(!t.isInstancedMesh)return;
 for(let i=0;i<t.count;i++){
  t.getMatrixAt(i,m);const data=m.elements.slice();seen.push(data);
  const far=Math.abs(data[12])>185;
  assert.equal(t.castShadow,!far);assert.equal(t.receiveShadow,!far);
  assert.equal(t.geometry,far?low:full.geometry);
  const k=originals.findIndex(a=>a.every((x,j)=>x===data[j]));
  assert.notEqual(k,-1);const tint=new THREE.Color();t.getColorAt(i,tint);assert.ok(Math.abs(tint.r-k*.1)<1e-6);
 }
});
assert.equal(seen.length,4);
assert.equal(new Set(seen.map(a=>a.join(','))).size,4);
console.log('PASS route detail preserves transforms/tint and excludes distant shadows');
