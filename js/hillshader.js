// The part of every material that knows about hills. js/terrain.js fills in the heights.
import * as THREE from '../lib/three.module.min.js';
import { GRID } from './hills.js';

export const hills = {
  hillMap: { value: null }, hillBase: { value: 0 }, hillOn: { value: 1 },
  hillBox: { value: new THREE.Vector4(GRID.west, GRID.north, GRID.step, 0) },
};

const HEAD = `
uniform highp sampler2D hillMap;
uniform highp vec4 hillBox;
uniform highp float hillBase, hillOn;
varying highp vec2 vSlope;
/** The height of the land, and how it slopes. The same sum as hill() in js/hills.js. */
highp vec3 landAt(highp vec2 p) {
  highp vec2 g = clamp((p - hillBox.xy) / hillBox.z, vec2(0.0), vec2(${GRID.cols - 1}.0, ${GRID.rows - 1}.0) - 0.001);
  ivec2 i = ivec2(g);
  highp vec2 f = g - vec2(i);
  highp float a = texelFetch(hillMap, i, 0).r, b = texelFetch(hillMap, i + ivec2(1, 0), 0).r;
  highp float c = texelFetch(hillMap, i + ivec2(0, 1), 0).r, d = texelFetch(hillMap, i + ivec2(1, 1), 0).r;
  return vec3(mix(mix(a, b, f.x), mix(c, d, f.x), f.y), mix(b - a, d - c, f.y) / hillBox.z, mix(c - a, d - b, f.x) / hillBox.z);
}`;
// RIGID: a thing that keeps its shape, and is lifted as one; FLAT: not in the town at all
const PROJECT = `
vec4 lifted = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  lifted = instanceMatrix * lifted;
#endif
lifted = modelMatrix * lifted;
#ifndef FLAT
  #ifdef RIGID
    highp vec3 land = landAt(modelMatrix[3].xz);
  #else
    highp vec3 land = landAt(lifted.xz);
  #endif
  lifted.y += (land.x - hillBase) * hillOn;
  vSlope = land.yz * hillOn;
#else
  vSlope = vec2(0.0);
#endif
vec4 mvPosition = viewMatrix * lifted;
gl_Position = projectionMatrix * mvPosition;`;

export function onHills(shader) {
  Object.assign(shader.uniforms, hills);
  let v = shader.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <project_vertex>', PROJECT);
  // name tags and the like, which always face you
  v = v.replace(/vec4 mvPosition = modelViewMatrix\s*\[\s*3\s*\];/, `vec4 stood = modelMatrix[3];
  stood.y += (landAt(stood.xz).x - hillBase) * hillOn;
  vec4 mvPosition = viewMatrix * stood;`);
  shader.vertexShader = v;
}
// every material, unless it says otherwise
THREE.Material.prototype.onBeforeCompile = onHills;
THREE.Material.prototype.customProgramCacheKey = () => 'hills';
