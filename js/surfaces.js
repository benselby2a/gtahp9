// What things are made of: brick, tiles, grass, tarmac, glass and paint, all worked out as they
// are drawn, so there are no pictures to download. js/sunlight.js puts this on the materials.

/** Each corner of the town and of a car carries one of these in the fourth part of its colour. */
export const KIND = { brick: 1, render: 2, tiles: 3, grass: 4, tarmac: 5, paving: 6, glass: 7, paint: 8, flint: 9, plain: 255 };

export const VERTEX = `
#include <project_vertex>
{
  #ifdef USE_SKINNING
    vec3 facing = objectNormal;
  #else
    vec3 facing = normal;
  #endif
  #ifdef USE_INSTANCING
    facing = mat3(instanceMatrix) * facing;
  #endif
  vAt = lifted.xyz;
  vFace = mat3(modelMatrix) * facing;
}`;

export const HEAD = `
varying highp vec3 vAt;
varying highp vec3 vFace;
varying highp vec2 vSlope;
uniform highp vec3 sunDir;
uniform vec3 shadeHue, skyLow, skyHigh;
uniform vec4 sunOn;          // how strong; the wide shadows; the close ones; textures
uniform highp mat4 wideTo, nearTo;
uniform highp float wideRise;     // how much higher you stand than when the wide map was drawn
uniform highp sampler2DShadow wideMap, nearMap;

float hash(highp vec2 p) {
  highp vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(highp vec2 p) {
  highp vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
/** 1 in the sun, 0 in shadow, fading out towards the edge of what the map covers. */
float sunny(highp sampler2DShadow map, highp mat4 to, highp vec3 at, float texel) {
  highp vec3 c = (to * vec4(at, 1.0)).xyz;
  float edge = max(abs(c.x), abs(c.y));
  if (edge > 0.98) return 1.0;
  c = c * 0.5 + 0.5;
  float s = texture(map, c + vec3(-0.6, -0.9, 0) * texel) + texture(map, c + vec3(0.9, -0.6, 0) * texel)
    + texture(map, c + vec3(0.6, 0.9, 0) * texel) + texture(map, c + vec3(-0.9, 0.6, 0) * texel);
  return mix(s * 0.25, 1.0, smoothstep(0.82, 0.98, edge));
}
/** How much lighter or darker this spot is than plain paint would be. px: metres to a pixel. */
float grain(float kind, highp vec3 at, vec3 n, float px) {
  if (kind > 8.5) {                                   // flint: dark and pale stones set in mortar
    highp vec2 uv = vec2(dot(at.xz, normalize(vec2(-n.z, n.x) + 1e-5)), at.y) / vec2(0.17, 0.13);
    uv.x += hash(vec2(floor(uv.y), 3.0));
    vec2 f = abs(fract(uv) - 0.5);
    float near = 1.0 - smoothstep(0.04, 0.16, px);
    return 1.0 + (noise(uv * 0.12) - 0.5) * 0.16 + near * (smoothstep(0.5, 0.36, max(f.x, f.y)) * (hash(floor(uv)) * 0.62 - 0.5) + 0.12);
  }
  if (kind < 2.5) {                                   // walls
    highp vec2 t = normalize(vec2(-n.z, n.x) + 1e-5);
    highp vec2 uv = vec2(dot(at.xz, t), at.y);
    if (kind > 1.5) return 1.0 + (noise(uv * 1.3) - 0.5) * 0.12 + (noise(uv * 11.0) - 0.5) * 0.12 * (1.0 - smoothstep(0.04, 0.12, px));
    float near = 1.0 - smoothstep(0.035, 0.11, px);
    highp float row = floor(uv.y / 0.17);
    highp vec2 b = vec2(uv.x / 0.5 + 0.5 * mod(row, 2.0), uv.y / 0.17);
    vec2 f = fract(b), e = min(f, 1.0 - f) * vec2(0.5, 0.17);
    float soft = max(px, 0.006);
    float joint = 1.0 - smoothstep(0.012, 0.012 + soft, min(e.x, e.y));
    return 1.0 + (noise(uv * 0.6) - 0.5) * 0.14 + near * ((hash(floor(b)) - 0.5) * 0.34 + joint * 0.42);
  }
  if (kind < 3.5) {
    if (n.y > 0.97) return 1.0 + (noise(at.xz * 5.0) - 0.5) * 0.16 * (1.0 - smoothstep(0.1, 0.3, px));
    float lean = length(n.xz);
    highp vec2 t = vec2(-n.z, n.x) / lean;
    highp vec2 b = vec2(dot(at.xz, t) / 0.34, at.y / lean / 0.42);
    b.x += 0.5 * mod(floor(b.y), 2.0);
    vec2 f = fract(b);
    float near = 1.0 - smoothstep(0.08, 0.24, px);
    float lip = smoothstep(0.72, 0.98, f.y) * 0.42 + (1.0 - smoothstep(0.0, 0.1, min(f.x, 1.0 - f.x))) * 0.14;
    return 1.0 + (noise(b * 0.16) - 0.5) * 0.2 + near * ((hash(floor(b)) - 0.5) * 0.3 + 0.1 - lip);
  }
  float close = 1.0 - smoothstep(0.05, 0.16, px);
  if (kind < 4.5) return 1.0 + (noise(at.xz * 0.28) - 0.5) * 0.22 + (noise(at.xz * 1.7) - 0.5) * 0.16 * (1.0 - smoothstep(0.2, 0.6, px)) + (noise(at.xz * vec2(9.0, 5.0)) - 0.5) * 0.34 * close;
  if (kind < 5.5) return 1.0 + (noise(at.xz * 0.4) - 0.5) * 0.16 + (noise(at.xz * 23.0) - 0.5) * 0.3 * (1.0 - smoothstep(0.015, 0.05, px));
  return 1.0 + (noise(at.xz * 0.7) - 0.5) * 0.1 + (noise(at.xz * 12.0) - 0.5) * 0.14 * close;
}
/** The sky as seen in glass or paint, with clouds that slide by as you move. */
vec3 mirrored(vec3 r, highp vec3 at) {
  if (r.y < 0.0) return mix(skyLow * 0.55, vec3(0.05, 0.08, 0.05), smoothstep(0.0, -0.25, r.y));
  highp vec2 p = r.xz / (r.y + 0.3) * 1.7 + at.xz * 0.05;
  float cloud = smoothstep(0.45, 0.7, noise(p) * 0.7 + noise(p * 2.3) * 0.3);
  return mix(mix(skyLow, skyHigh, smoothstep(0.0, 0.7, r.y)), vec3(1.0), cloud * 0.75);
}`;

export const COLOUR = `
float kind = 255.0;
#ifdef USE_COLOR_ALPHA
  diffuseColor.rgb *= vColor.rgb;
  kind = floor(vColor.a * 255.0 + 0.5);
#else
  #include <color_fragment>
#endif
{
  highp vec3 look = vAt - cameraPosition;
  float px = max(length(dFdx(vAt)), length(dFdy(vAt)));
  vec3 n = normalize(vFace + vec3(0.0, 1e-5, 0.0));
  // seen from behind? On a hill the ground leans, and may be above your eye without being overhead
  if (dot(n - n.y * vec3(vSlope.x, 0.0, vSlope.y), look) > 0.03 * length(look)) n = -n;
  float ndl = dot(n, sunDir);
  #ifdef LEAFY
    ndl = ndl * 0.6 + 0.4;                            // light comes through leaves
  #endif
  highp vec3 off = vAt + n * 0.14 + vec3(0.0, wideRise, 0.0);
  float open = 1.0;
  if (sunOn.y > 0.0) open = sunny(wideMap, wideTo, off, 1.0 / 2048.0);
  if (sunOn.z > 0.0) open = min(open, sunny(nearMap, nearTo, vAt + n * 0.09, 1.0 / 1024.0));
  if (sunOn.w > 0.0 && (kind < 6.5 || kind > 8.5 && kind < 9.5)) diffuseColor.rgb *= grain(kind, vAt, n, px);
  #ifdef TOWN
    float sun = open * smoothstep(0.0, 0.25, ndl);
    vec3 lit = mix(shadeHue * (0.9 + 0.2 * n.y), vec3(n.y > 0.95 ? clamp(1.0 - dot(vSlope, sunDir.xz) * 1.6, 0.7, 1.25) : 0.72 + 0.34 * ndl), sun);
    #ifdef LEAFY
      lit = mix(lit, vec3(0.86, 0.9, 0.86), 0.38);
    #endif
    diffuseColor.rgb *= mix(vec3(0.8 + 0.2 * n.y), lit, sunOn.x);
  #else
    float sun = mix(1.0, open, smoothstep(0.0, 0.2, ndl));      // the model has its own shading already
    diffuseColor.rgb *= mix(vec3(1.0), mix(shadeHue * 1.15, vec3(1.0), sun), sunOn.x);
  #endif
  if (kind > 6.5 && kind < 8.5) {
    vec3 v = normalize(look), r = reflect(v, n);
    float edge = pow(1.0 - max(0.0, -dot(v, n)), 5.0);
    bool glass = kind < 7.5;
    diffuseColor.rgb = mix(diffuseColor.rgb, mirrored(r, vAt), glass ? 0.3 + 0.6 * edge : 0.025 + 0.5 * edge);
    float glint = pow(max(0.0, dot(r, sunDir)), glass ? 260.0 : 70.0);
    diffuseColor.rgb += vec3(1.0, 0.95, 0.82) * glint * open * sunOn.x * (glass ? 1.0 : 0.6);
  }
}`;
