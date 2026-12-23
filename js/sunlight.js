// The sun: where it is, what is in shadow, and the material settings that go with it.
// Still things cast into a wide map that is redrawn only now and then; moving things into a
// small one drawn every frame.
import * as THREE from '../lib/three.module.min.js';
import { VERTEX, HEAD, COLOUR } from './surfaces.js';
import { onHills, hills } from './hillshader.js';
import { sunAt } from './daynight.js';

export const SKY = { low: 0xcfe6f2, high: 0x5fa8e0 };
/** Which map a thing casts into: mesh.layers.enable(CASTS.still). */
export const CASTS = { still: 1, moving: 2 };
const WIDE = { size: 2048, reach: 100, step: 14 }, NEAR = { size: 1024, reach: 34 };
const TURN = 0.008;             // how far the sun moves, in radians, before the wide map is redrawn
// where the light comes from in the town's painted shadows, for phones that can't manage real ones
const PAINTED = new THREE.Vector3(-0.6, 1, -0.8).multiplyScalar(1 / Math.hypot(0.6, 1, 0.8));

const uniforms = {
  sunDir: { value: PAINTED.clone() }, sunOn: { value: new THREE.Vector4(1, 0, 0, 1) },
  shadeHue: { value: new THREE.Color().setRGB(0.4, 0.47, 0.62) }, skyLow: { value: new THREE.Color(SKY.low) }, skyHigh: { value: new THREE.Color(SKY.high) },
  wideTo: { value: new THREE.Matrix4() }, nearTo: { value: new THREE.Matrix4() }, wideRise: { value: 0 }, wideMap: { value: null }, nearMap: { value: null },
};

/** Puts a material in the sun. town: walls and ground, which have no shading of their own. */
export function sunlit(material, town = false) {
  if (town) material.defines = { ...material.defines, TOWN: '' };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying highp vec3 vAt;\nvarying highp vec3 vFace;').replace('#include <project_vertex>', VERTEX);
    onHills(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <color_fragment>', COLOUR);
  };
  material.customProgramCacheKey = () => 'sunlit';
  return material;
}

/** The smudge under a car or a person, for when there are no real shadows. */
export const smudge = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });

// stands in where there are no shadows: a map has to be there even when nobody looks at it
const nothing = new THREE.DepthTexture(1, 1);
nothing.compareFunction = THREE.LessEqualCompare;
nothing.needsUpdate = true;
/** Draws something that isn't in the town, such as a portrait, with no sun or shadows on it. */
export function withoutSun(draw) {
  const { sunOn, wideMap, nearMap } = uniforms, was = sunOn.value, maps = [wideMap.value, nearMap.value];
  sunOn.value = new THREE.Vector4(); wideMap.value = nearMap.value = nothing; hills.hillOn.value = 0;
  draw();
  hills.hillOn.value = 1;
  sunOn.value = was; [wideMap.value, nearMap.value] = maps;
}

export function createSun(renderer, scene) {
  const black = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 });      // set back, or things shade themselves in stripes
  const make = (spec, layer) => {
    const depth = new THREE.DepthTexture(spec.size, spec.size);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    const target = new THREE.WebGLRenderTarget(spec.size, spec.size, { depthTexture: depth, format: THREE.RedFormat, generateMipmaps: false });
    const camera = new THREE.OrthographicCamera(-spec.reach, spec.reach, spec.reach, -spec.reach, 10, 400);
    camera.layers.set(layer);
    renderer.initRenderTarget(target);
    return { ...spec, target, camera };
  };
  const wide = make(WIDE, CASTS.still), near = make(NEAR, CASTS.moving);
  uniforms.wideMap.value = wide.target.depthTexture; uniforms.nearMap.value = near.target.depthTexture;
  const dir = new THREE.Vector3(), drawn = { x: 1e9, y: 0, base: 0, dir: new THREE.Vector3() }, at = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), out = new THREE.Vector3();
  let real = true, stale = true;

  function cast(map, x, z, to) {
    const cam = map.camera, texel = map.reach * 2 / map.size;
    cam.position.copy(dir).multiplyScalar(200);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
    // moved by whole dots of the map, so that edges don't crawl
    cam.matrixWorld.extractBasis(right, up, out);
    at.set(x, 0, z);
    const a = Math.round(at.dot(right) / texel) * texel, b = Math.round(at.dot(up) / texel) * texel, c = at.dot(out);
    cam.position.addScaledVector(right, a).addScaledVector(up, b).addScaledVector(out, c);
    cam.updateMatrixWorld();
    to.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    renderer.setRenderTarget(map.target);
    renderer.clear();
    renderer.render(scene, cam);
  }

  return {
    /** Something still has been knocked down or put back. */
    changed() { stale = true; },
    setLevel(shadows, rich) {
      real = shadows; stale = true;
      uniforms.sunOn.value.set(1, real ? 1 : 0, real ? 1 : 0, rich ? 1 : 0);
      smudge.visible = !real;
    },
    /** Before the picture is drawn. hour: the time of day; dark: 0 to 1. */
    update(view, hour, dark) {
      uniforms.sunOn.value.x = 1 - dark;
      if (!real) { uniforms.sunDir.value.copy(PAINTED); return; }
      const [x, y, z] = sunAt(hour);
      dir.set(x, y, z);
      uniforms.sunDir.value.copy(dir);
      const day = dark < 0.98;
      uniforms.sunOn.value.y = uniforms.sunOn.value.z = day ? 1 : 0;
      smudge.visible = !day;
      if (!day) { stale = true; return; }
      const back = scene.background, fog = scene.fog;
      scene.overrideMaterial = black; scene.background = null; scene.fog = null;
      if (stale || Math.hypot(view.x - drawn.x, view.y - drawn.y) > WIDE.step || drawn.dir.angleTo(dir) > TURN) {
        stale = false;
        drawn.x = view.x; drawn.y = view.y; drawn.dir.copy(dir); drawn.base = hills.hillBase.value;
        cast(wide, view.x, view.y, uniforms.wideTo.value);
      }
      uniforms.wideRise.value = hills.hillBase.value - drawn.base;
      // the wide map is up to TURN behind: the small one keeps in step with it
      dir.copy(drawn.dir);
      cast(near, view.x, view.y, uniforms.nearTo.value);
      renderer.setRenderTarget(null);
      scene.overrideMaterial = null; scene.background = back; scene.fog = fog;
    },
  };
}
