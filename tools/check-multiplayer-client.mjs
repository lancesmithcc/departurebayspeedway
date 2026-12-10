import {register} from 'node:module';import assert from 'node:assert/strict';
const base=new URL('../',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,next){if(s==='three')return {url:'${base}lib/build/three.module.js',shortCircuit:true};if(s.startsWith('three/addons/'))return {url:'${base}lib/examples/jsm/'+s.slice(13),shortCircuit:true};return next(s,c)}`),import.meta.url);
const THREE=await import('three');const {Multiplayer,MULTIPLAYER_QUEUE_MESSAGE}=await import(base+'src/multiplayer.js');
const scene=new THREE.Scene(),root=new THREE.Group(),leanG=new THREE.Group(),pitchG=new THREE.Group(),bikeGroup=new THREE.Group(),modelRoot=new THREE.Group();root.add(leanG);leanG.add(pitchG);pitchG.add(bikeGroup);bikeGroup.add(modelRoot);const mesh=new THREE.Mesh(new THREE.BoxGeometry(.4,1.5,.5),new THREE.MeshStandardMaterial());mesh.position.y=.9;modelRoot.add(mesh);scene.add(root);const player={root,leanG,pitchG,bikeGroup,modelRoot,procParts:[],pos:new THREE.Vector3(),v:10,groundAt:()=>0};let sourceDisposed=0;mesh.geometry.addEventListener('dispose',()=>sourceDisposed++);let admission=0,waiting=0,disconnections=0,reply={token:'secret',playerId:'self',status:'waiting',queuePosition:1,players:[]};let status=200;globalThis.fetch=async()=>({ok:status===200,status,json:async()=>reply});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({fillRect(){},beginPath(){},arc(){},fill(){},fillText(){}})})};
const mp=new Multiplayer(scene,player,{onAdmission:()=>admission++,onWaiting:v=>{waiting++;assert.equal(v.message,MULTIPLAYER_QUEUE_MESSAGE)},onDisconnect:()=>disconnections++});assert.equal(mp.status,'idle');await mp.join();assert.equal(waiting,1);reply={...reply,status:'active',players:[{id:'self',state:{x:0,y:0,z:0,heading:0,speed:10,lean:0,pitch:0}},{id:'other',name:'Nanaimo Ned',state:{x:1,y:0,z:1,heading:0,speed:10,lean:0,pitch:0}}]};await mp._poll();assert.equal(admission,1);assert.equal(mp.remotes.size,1);const remote=mp.remotes.get('other');assert.equal(remote.name,'Nanaimo Ned');assert.notEqual(remote.root,root);assert.ok(remote.badge);let badgeDisposed=0;remote.badge.texture.addEventListener('dispose',()=>badgeDisposed++);remote.badge.material.addEventListener('dispose',()=>badgeDisposed++);const srcPos=mesh.geometry.attributes.position.array.slice();mp.update(.01);assert.deepEqual(mesh.geometry.attributes.position.array,srcPos);reply.players=Array.from({length:12},(_,i)=>({id:'peer'+i,state:{x:i,y:0,z:0,heading:0,speed:3,lean:0,pitch:0}}));await mp._poll();assert.equal(mp.remotes.size,6,'maximum six other riders');assert.equal(badgeDisposed,2,'owned badge texture and material disposed');reply.players=[{id:'broken',state:{x:NaN,y:0,z:0,heading:0,speed:1,lean:0,pitch:0}}];await mp._poll();assert.equal(mp.remotes.size,0,'reject invalid coordinates');pitchG.rotation.x=15;leanG.rotation.z=-21;assert.ok(Math.abs(mp._snapshot().pitch)<=Math.PI);assert.ok(Math.abs(mp._snapshot().lean)<=Math.PI);reply.players=[];await mp._poll();assert.equal(mp.remotes.size,0);status=401;reply={code:'SESSION_EXPIRED'};await mp._poll();assert.equal(mp.status,'disconnected');assert.equal(disconnections,1);mp.update(.1);assert.equal(disconnections,1);mp.leave();assert.equal(mp.status,'idle');assert.equal(sourceDisposed,0,'remote removal must not dispose local geometry');let release=0,resolveJoin;globalThis.fetch=(url)=>{if(url.endsWith('/leave')){release++;return Promise.resolve({ok:true,status:200,json:async()=>({})});}return new Promise(resolve=>resolveJoin=()=>resolve({ok:true,status:200,json:async()=>({token:'late',playerId:'late-id',status:'active',players:[]})}));};const late=new Multiplayer(scene,player,{onAdmission:()=>{throw Error('late admission after leave')}});const joining=late.join();late.leave();resolveJoin();await joining;assert.equal(late.status,'idle');assert.equal(release,1,'late admission releases reservation');console.log('PASS queue admission, own-id excluded, independent GLB clone, departure cleanup, disconnect once, explicit-only join');

let prompted=0,sentName=null;
const named=new Multiplayer(scene,player,{onNameRequired:()=>prompted++});
await named.join();assert.equal(prompted,1);assert.equal(named.status,'idle');
globalThis.fetch=async(url,options)=>{const body=JSON.parse(options.body);if(url.endsWith('/join'))sentName=body.name;return {ok:true,status:200,json:async()=>url.endsWith('/leave')?{left:true}:{token:'named-session',playerId:'named-id',status:'active',slot:0,players:[]}};};
named.name='Nanaimo Ned';await named.join();assert.equal(sentName,'Nanaimo Ned');assert.equal(named.status,'active');named.leave();
console.log('PASS name prompt before admission, name join payload, named remote rider');

const skinned = new THREE.SkinnedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
const bone = new THREE.Bone();
skinned.add(bone);
skinned.bind(new THREE.Skeleton([bone]));
modelRoot.add(skinned);
const rigMp = new Multiplayer(scene, player);
const baseNodes = scene.children.length;
for (let cycle = 0; cycle < 40; cycle++) {
  const remote = rigMp._buildRemote('owned'+cycle, 1, 'Rider');
  rigMp.remotes.set(remote.id, remote);
  const copy = [...remote.ownedSkeletons][0];
  assert.ok(copy && copy !== skinned.skeleton);
  copy.computeBoneTexture();
  let disposed=0;
  copy.boneTexture.addEventListener('dispose', () => disposed++);
  rigMp._remove(remote.id);
  assert.equal(disposed,1);
  assert.equal(copy.boneTexture,null);
  assert.equal(scene.children.length,baseNodes);
}
assert.equal(skinned.skeleton.bones[0],bone);
assert.equal(rigMp.remotes.size,0);
console.log('PASS forty remote rider rejoins release owned GPU skin textures');
