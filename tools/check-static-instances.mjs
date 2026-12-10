import {register} from 'node:module';
import assert from 'node:assert/strict';
const base=new URL('../',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,next){if(s==='three')return {url:'${base}lib/build/three.module.js',shortCircuit:true};return next(s,c)}`),import.meta.url);
const THREE=await import('three');
const {tileStaticInstances}=await import('../src/static-instances.js');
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
