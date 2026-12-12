// water_sky.js — ocean (reflective Water), sky, sun, fog, environment lighting
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { Water } from 'three/addons/objects/Water.js';
import { TEX } from './textures.js';
import { createSolarClock, reflectionIntervalMs } from './solar-time.js';

export function buildSkyWater(scene, renderer, opts = {}) {
  // A real-time solar clock sampled once a minute; no polling or server API.
  const solarClock=createSolarClock(opts.now || Date.now);
  let solar=solarClock.sample();
  const sunDir = new THREE.Vector3(solar.x,solar.y,solar.z);
  const lightDir=new THREE.Vector3();
  const nightDir=new THREE.Vector3(-.55,.50,.65).normalize();
  const a=new THREE.Color(), b=new THREE.Color();
  const mix=(from,to,t)=>a.set(from).lerp(b.set(to),t).getHex();
  const lerp=(a,b,t)=>a+(b-a)*t;
  const palette = (s) => ({
    skyTint: mix(0x192b4b,0xffffff,s.sky),
    cloudTint:mix(0x14233d,0xffffff,s.sky),
    sunSprite:mix(0xff9c55,0xfff6df,s.sun),
    sunColor:mix(0x7394c6,mix(0xffb47f,0xfff0df,s.sun),s.sky),
    sunIntensity:lerp(.26,2.55,s.sun),
    hemiSky:mix(0x7294cb,0xc3d3db,s.sky),
    hemiGround:mix(0x43536b,0x454b41,s.sky),
    hemiIntensity:lerp(.52,.98,s.sky),
    fog:mix(0x151f34,mix(0xc4d3dc,0xd09b89,s.twilight*.35),s.sky),
    fogNear:lerp(100,220,s.sky),fogFar:lerp(1800,3000,s.sky),
    envIntensity:lerp(.05,.45,s.sky),
    waterColor:mix(0x051322,0x0b3642,s.sky),
    waterSun:mix(0x010203,0xffe9c4,s.sun),
    waterReflectionFloor:lerp(.008,.1,s.sky),
  });
  const normal=palette(solar);
  function setDirections(){
    sunDir.set(solar.x,solar.y,solar.z);
    // Actual sun disc follows the geographic vector; the small no-shadow
    // night fill is artistic, not a claim to the real lunar position.
    lightDir.copy(nightDir).lerp(sunDir,solar.directionBlend).normalize();
    if(lightDir.y<.05){lightDir.y=.05;lightDir.normalize();}
  }
  setDirections();

  // ----- sky -----
  // The Sky shader's radiance blows out to flat white under ACES tone mapping, so it
  // is kept for environment lighting only and the visible dome is an explicit gradient
  // with a sun disc, which holds its colour through the tonemap.
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(6000, 32, 20),
    new THREE.MeshBasicMaterial({ map: TEX.skyGradient, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  sky.renderOrder = -2;
  scene.add(sky);

  // sun disc + glow, placed on the dome
  const sunSprite = new THREE.Mesh(
    new THREE.CircleGeometry(24, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff6df, fog: false, depthWrite: false, transparent: true, opacity: 0.95 }),
  );
  sunSprite.position.copy(sunDir).multiplyScalar(5200);
  sunSprite.renderOrder = -1;
  scene.add(sunSprite);

  // ----- environment (PBR reflections from sky) -----
  const pmrem = new THREE.PMREMGenerator(renderer);
  const skyScene = new THREE.Scene();
  const sky2 = new Sky();
  sky2.scale.setScalar(48000);
  const su2 = sky2.material.uniforms;
  su2.turbidity.value = 3.4; su2.rayleigh.value = 2.1;
  su2.mieCoefficient.value = 0.0045; su2.mieDirectionalG.value = 0.86;
  // One prefiltered neutral daytime environment for the entire session.
  // Night only changes its intensity; no periodic PMREM/GPU rebuild.
  su2.sunPosition.value.set(-.6,.6,.53).normalize();
  skyScene.add(sky2);
  const envRT = pmrem.fromScene(skyScene);
  scene.environment = envRT.texture;
  // Only the output remains live. Release the temporary sky and PMREM scratch buffers.
  pmrem.dispose();
  sky2.geometry.dispose();
  sky2.material.dispose();
  // The Sky's radiance is enormous; at full strength it floods every material with
  // ambient and washes greens out to pale mint. Keep it as a subtle fill.
  scene.environmentIntensity = 0.45;

  // ----- lights -----
  const sun = new THREE.DirectionalLight(normal.sunColor,normal.sunIntensity);
  sun.position.copy(lightDir).multiplyScalar(600);
  sun.castShadow = solar.shadows;
  // 2048 is the desktop map; a phone gets a quarter of the texels for most of the
  // look, and it is the single biggest thing the tile-based GPUs choke on here.
  const shadowSize = opts.shadowMapSize || 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const sc = sun.shadow.camera;
  sc.left = -75; sc.right = 75; sc.top = 75; sc.bottom = -75;
  sc.near = 50; sc.far = 1400;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.12;
  sun.shadow.radius = 2;
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0xc3d3db, 0x454b41, 0.98);
  scene.add(hemi);

  scene.fog = new THREE.Fog(0xc4d3dc, 220, 3000);

  // ----- cloud dome: the Sky shader alone renders a bare gradient -----
  TEX.clouds.wrapS = TEX.clouds.wrapT = THREE.RepeatWrapping;
  TEX.clouds.repeat.set(6, 3);
  const cloudMat = new THREE.MeshBasicMaterial({
    map: TEX.clouds, transparent: true, opacity: 0.85, depthWrite: false,
    side: THREE.BackSide, fog: false,
  });
  // shallow cap: clouds ride above the horizon, never behind the hills
  const cloudGeo = new THREE.SphereGeometry(5600, 40, 16, 0, Math.PI * 2, 0, Math.PI * 0.42);
  const clouds = new THREE.Mesh(cloudGeo, cloudMat);
  clouds.position.y = -900;
  clouds.renderOrder = 1;
  scene.add(clouds);

  // ----- ocean -----
  TEX.waterNormals.wrapS = TEX.waterNormals.wrapT = THREE.RepeatWrapping;
  const waterGeo = new THREE.PlaneGeometry(16000, 16000);
  const water = new Water(waterGeo, {
    textureWidth: opts.touch ? 256 : 512,
    textureHeight: opts.touch ? 256 : 512,
    waterNormals: TEX.waterNormals,
    sunDirection: lightDir.clone(),
    sunColor: 0xffe9c4,
    waterColor: 0x0b3642,
    distortionScale: 2.4,
    fog: true,
  });
  // The bundled Water shader adds a fixed grey reflection floor even at night.
  // Scale that existing constant via one uniform (not another texture or pass).
  water.material.uniforms.scrogReflectionFloor={value:normal.waterReflectionFloor};
  water.material.fragmentShader=water.material.fragmentShader
    .replace('uniform vec3 sunColor;', 'uniform vec3 sunColor; uniform float scrogReflectionFloor;')
    .replace('vec3( 0.1 ) + reflectionSample', 'vec3( scrogReflectionFloor ) + reflectionSample');
  // Water's off-screen reflection renders the world again. Far inland and
  // after dark, reduce its cadence; water motion still runs every frame.
  const renderReflection = water.onBeforeRender;
  let lastReflection = -Infinity, shoreDistance=0;
  water.onBeforeRender = function (...args) {
    const now = performance.now();
    if (now - lastReflection < reflectionIntervalMs(shoreDistance,solar.sky,opts.touch)) return;
    lastReflection = now;
    renderReflection.apply(this, args);
  };
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.42;
  water.material.uniforms.size.value = 3.4;
  scene.add(water);

  function updateShadow(target) {
    sun.position.copy(lightDir).multiplyScalar(600).add(target);
    sun.target.position.copy(target);
    sun.target.updateMatrixWorld();
  }

  function applyNormal(){
    sky.material.color.set(normal.skyTint);
    cloudMat.color.set(normal.cloudTint);
    sunSprite.material.color.set(normal.sunSprite);
    sun.color.set(normal.sunColor);sun.intensity=normal.sunIntensity;
    hemi.color.set(normal.hemiSky);hemi.groundColor.set(normal.hemiGround);hemi.intensity=normal.hemiIntensity;
    scene.fog.color.set(normal.fog);scene.fog.near=normal.fogNear;scene.fog.far=normal.fogFar;
    scene.environmentIntensity=normal.envIntensity;
    water.material.uniforms.waterColor.value.set(normal.waterColor);
    water.material.uniforms.sunColor.value.set(normal.waterSun);
    water.material.uniforms.scrogReflectionFloor.value=normal.waterReflectionFloor;
  }
  function applySolarGeometry(){
    sun.castShadow=solar.shadows;
    sunSprite.visible=solar.disc;
    water.material.uniforms.sunDirection.value.copy(lightDir);
    sun.position.copy(lightDir).multiplyScalar(600).add(sun.target.position);
  }
  applyNormal();applySolarGeometry();

  // Domes follow the camera. Mutate the baseline palette in place, because
  // Apocalypse retains that object and blends back into the current time.
  function update(dt, camPos) {
    const next=solarClock.sample();
    if(next){
      solar=next;setDirections();Object.assign(normal,palette(solar));applySolarGeometry();
      // Force the next reflection to use the new shade, even after sleep.
      lastReflection=-Infinity;
    }
    water.material.uniforms.time.value += dt * 0.7;
    cloudMat.map.offset.x += dt * 0.0016;
    if (camPos) {
      if(opts.coastDistance)shoreDistance=opts.coastDistance(camPos.x,camPos.z);
      sky.position.set(camPos.x, 0, camPos.z);
      clouds.position.set(camPos.x, -900, camPos.z);
      if(sunSprite.visible){
        sunSprite.position.copy(sunDir).multiplyScalar(5200).add(camPos);
        sunSprite.lookAt(camPos);
      }
    }
    return !!next;
  }

  // Everything the apocalypse needs a handle on. The dome, the clouds, the sun disc,
  // both lights and the ocean all get recoloured when the sky turns; nothing else in
  // the game touches them, so they are handed out rather than wrapped.
  return {
    water, sky, sun, sunDir, update, updateShadow, fogColor: 0xcfd8dd,
    sunSprite, clouds, cloudMat, hemi, skyMat: sky.material,
    normal,
    // Read-only diagnostics for reproducible day/night checks.
    solarState:()=>({...solar}),
  };
}
