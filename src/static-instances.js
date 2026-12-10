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
