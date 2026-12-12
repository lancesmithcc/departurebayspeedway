import * as THREE from 'three';

// Static world-space transforms split only the draw batches, never placement,
// material, tint, or collision data. Three tests the bounds per view (including
// shadows and water reflections) instead of submitting a whole-city batch.
export function tileStaticInstances(source, cellSize = 160, name = 'Vegetation') {
  const grid = new Map(), matrix = new THREE.Matrix4(), color = new THREE.Color();
  for (let i = 0; i < source.count; i++) {
    source.getMatrixAt(i, matrix);
    const key = Math.floor(matrix.elements[12] / cellSize) + ':' + Math.floor(matrix.elements[14] / cellSize);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(i);
  }
  const group = new THREE.Group();
  group.name = name;
  for (const [key, indices] of grid) {
    const tile = new THREE.InstancedMesh(source.geometry, source.material, indices.length);
    tile.name = name + ' ' + key;
    tile.castShadow = source.castShadow;
    tile.receiveShadow = source.receiveShadow;
    for (let i = 0; i < indices.length; i++) {
      source.getMatrixAt(indices[i], matrix);
      tile.setMatrixAt(i, matrix);
      if (source.instanceColor) {
        source.getColorAt(indices[i], color);
        tile.setColorAt(i, color);
      }
    }
    tile.computeBoundingSphere();
    group.add(tile);
  }
  // The staging mesh was never added to the scene; do not dispose the shared
  // geometry or material now owned by the tiles.
  source.dispose();
  return group;
}

// Build-time route LOD: exactly preserve instances, transforms and optional tint;
// only the far render geometry/material changes. No per-frame switching or
// allocation, and distant vegetation need not enter the local shadow pass.
export function tileRouteDetailInstances(source, cellSize, name, isDistant, distantGeometry, distantMaterial) {
  const matrix = new THREE.Matrix4(), color = new THREE.Color();
  const near=[], far=[];
  for(let i=0;i<source.count;i++){
    source.getMatrixAt(i,matrix);
    (isDistant(matrix.elements[12],matrix.elements[14])?far:near).push(i);
  }
  const root=new THREE.Group(); root.name=name;
  const make=(indices,geometry,material,shadow,label)=>{
    if(!indices.length)return;
    const batch=new THREE.InstancedMesh(geometry,material,indices.length);
    batch.castShadow=shadow; batch.receiveShadow=shadow&&source.receiveShadow;
    for(let i=0;i<indices.length;i++){
      source.getMatrixAt(indices[i],matrix);batch.setMatrixAt(i,matrix);
      if(source.instanceColor){source.getColorAt(indices[i],color);batch.setColorAt(i,color);}
    }
    root.add(tileStaticInstances(batch,cellSize,label));
  };
  make(near,source.geometry,source.material,source.castShadow,name+' frontage');
  make(far,distantGeometry,distantMaterial,false,name+' backdrop');
  root.userData.detailCounts={near:near.length,far:far.length};
  source.dispose();
  if(!far.length && distantGeometry!==source.geometry)distantGeometry.dispose();
  return root;
}
