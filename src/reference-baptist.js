// Road-facing details from the supplied 02:12–02:18 drive frames.
// The City/OSM outline stays authoritative; roof profiles and heights are interpreted.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const REFERENCE_BAPTIST_NAME = 'Departure Bay Baptist Church';
// The fictional lawn party moves beside the mapped hall, not through it.
export const BAPTIST_LAWN = Object.freeze({along:-30,out:73,radius:20});
export function baptistApronAlong(out) {
  const t=Math.max(0,Math.min(1,(out-48)/19));
  return -18+(BAPTIST_LAWN.along+18)*t*t*(3-2*t);
}

export function buildReferenceBaptist(b, terrain, corridor) {
  const group = new THREE.Group();
  group.name = 'Departure Bay Baptist Church — drive reference';
  const pts = b.p.slice(0,-1);
  const wallY = 3.55;
  const cx = pts.reduce((s,p)=>s+p[0],0)/pts.length;
  const cz = pts.reduce((s,p)=>s+p[1],0)/pts.length;
  const ground = terrain.meshHeight(cx,cz) ?? terrain.groundHeight(cx,cz);
  const palette = {wall:0xddded4, base:0x939996, roof:0x545753, trim:0xe4e6de, gable:0x85949a, glass:0x505951};
  const buffers = Object.fromEntries(Object.keys(palette).map(k=>[k,[]]));
  const put = (key, geometry, x, y, z, angle=0)=>{
    geometry.rotateY(angle); geometry.translate(x,ground+y,z);
    if (geometry.index) { const raw=geometry; geometry=raw.toNonIndexed(); raw.dispose(); }
    buffers[key].push(geometry);
  };
  const box = (key,w,h,d,x,y,z,a)=>put(key,new THREE.BoxGeometry(w,h,d),x,y,z,a);
  const shape = new THREE.Shape(pts.map(([x,z])=>new THREE.Vector2(x,-z)));
  const solid = new THREE.ExtrudeGeometry(shape,{depth:wallY,bevelEnabled:false});
  solid.rotateX(-Math.PI/2);
  put('wall',solid,0,0,0);
  let area=0;
  for(let i=0;i<pts.length;i++){
    const [x,z]=pts[i], [ex,ez]=pts[(i+1)%pts.length];
    area+=x*ez-ex*z;
  }
  for(let i=0;i<pts.length;i++){
    const [x,z]=pts[i], [ex,ez]=pts[(i+1)%pts.length], len=Math.hypot(ex-x,ez-z);
    if(len<.2)continue;
    const tx=(ex-x)/len,tz=(ez-z)/len,nx=tz*Math.sign(area),nz=-tx*Math.sign(area);
    const mx=(x+ex)/2,mz=(z+ez)/2, angle=Math.atan2(-tz,tx);
    const [rx,rz]=corridor.pts[corridor.projectExact(mx,mz).i];
    const at=(k,w,h,d,u,y,out=.03)=>box(k,w,h,d,x+tx*u+nx*out,y,z+tz*u+nz*out,angle);
    const low=Math.min(terrain.meshHeight(mx,mz)??terrain.groundHeight(mx,mz),ground);
    const plinth=ground-low+.66;
    at('base',len,plinth,.14,len/2,.42-plinth/2,0);
    if(len<4 || ((rx-mx)*nx+(rz-mz)*nz)/Math.hypot(rx-mx,rz-mz)<.48)continue;
    // Continuous clerestory beneath the eaves; deeper glazed bays below it.
    at('trim',len-.12,.18,.24,len/2,3.43,.09);
    const n=Math.max(1,Math.floor((len-.4)/1.1)), pitch=(len-.4)/n;
    for(let j=0;j<n;j++)at('glass',pitch*.67,.42,.034,.2+(j+.5)*pitch,2.93,.034);
    const bays=Math.max(1,Math.floor(len/3));
    for(let j=0;j<bays;j++){
      const u=(j+.5)*len/bays;
      at('trim',1.24,1.61,.072,u,1.78,.035);
      at('glass',1.01,1.42,.035,u,1.78,.079);
    }
  }
  // Two simple intersecting gables follow the broad hall and its narrower wing.
  // Keep massing inside the measured building, rather than adding another hall.
  function gable(x,z,width,depth,rise,angle=0) {
    const x0=-width/2,x1=width/2,z0=-depth/2,z1=depth/2;
    const low=wallY-.03,high=low+rise;
    const geo=(positions,indices)=>{
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);
      g.computeVertexNormals();return g;
    };
    const o=.24;
    put('roof',geo([x0-o,low,z0-o, 0,high,z0-o, 0,high,z1+o, x0-o,low,z1+o,
                    0,high,z0-o, x1+o,low,z0-o, x1+o,low,z1+o, 0,high,z1+o],
                   [0,2,1,0,3,2,4,6,5,4,7,6]),x,0,z,angle);
    put('gable',geo([x0,low,z0, 0,high,z0, x1,low,z0, x0,low,z1, 0,high,z1, x1,low,z1],
                    [0,1,2,3,5,4]),x,0,z,angle);
  }
  gable(-1900.52,-1582.58,16.5,25,1.62,Math.PI/2);
  gable(-1894.51,-1562.05,12.7,28.3,1.30);
  for(const [key,parts] of Object.entries(buffers)){
    if(!parts.length)continue;
    const mesh=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({color:palette[key],roughness:key==='glass'?.38:.89}));
    mesh.name='Baptist '+key; mesh.castShadow=key==='wall'||key==='roof'; mesh.receiveShadow=true;
    group.add(mesh); parts.forEach(v=>v.dispose());
  }
  group.userData.referenceBaptist=true;
  group.userData.sourceFrames=['t02m12.0s_01321.jpg','t02m15.0s_01351.jpg','t02m18.0s_01381.jpg'];
  return group;
}
