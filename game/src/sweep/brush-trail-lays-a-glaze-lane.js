// The brush trail on the ice, and the glaze lane it turns into: clear polish behind red's brushes, black ice behind gold's.
// Both are drawn from the two tables of sweep/glaze-grid-half-foot.js, so what you see is what a stone rides on.
import { ClampToEdgeWrapping, DataTexture, FloatType, LinearFilter, RGBAFormat } from 'three';
import { SHEET } from '../ice/sheet-measurements.js';
import { ACROSS, ALONG } from './glaze-grid-half-foot.js';

/** Loose frost settles into the polish at this rate, per second. */
const SETTLES = 0.55;

function tableAsPicture() {
  const picture = new DataTexture(null, ALONG, ACROSS, RGBAFormat, FloatType, undefined, ClampToEdgeWrapping, ClampToEdgeWrapping, LinearFilter, LinearFilter);
  /** Half floats can be smoothed between cells on every graphics card. */
  picture.internalFormat = 'RGBA16F';
  return picture;
}

export const glazeUniforms = () => ({ glazeCells: { value: tableAsPicture() }, glazeEdges: { value: tableAsPicture() } });

/** Hands the lanes of the match that is being filmed to the ice, and lets the loose frost settle. */
export function layTheBrushTrail({ glazeUniforms: { glazeCells, glazeEdges } }) {
  return {
    update({ match: { glaze } }, seconds) {
      const settled = Math.exp(-SETTLES * seconds);
      for (let at = 2; at < glaze.cells.length; at += 4) glaze.cells[at] *= settled;
      for (const [picture, table] of [[glazeCells.value, glaze.cells], [glazeEdges.value, glaze.edges]]) {
        picture.image.data = table;
        picture.needsUpdate = true;
      }
    },
  };
}

export const glazeShader = /* glsl */`
  uniform sampler2D glazeCells;
  uniform sampler2D glazeEdges;

  /** How much of each glaze covers a spot, how far off its edge is and on which side, and what the brushes left there. */
  struct Glaze {
    float clear;
    float black;
    float edge;
    float side;
    float left;
    float frost;
    float arcs;
    vec2 lean;
  };

  vec2 cellOf(vec2 feet) { return (feet - vec2(${SHEET.farBackboard.toFixed(1)}, ${(-SHEET.halfWidth).toFixed(1)})) / vec2(${SHEET.length.toFixed(1)}, ${SHEET.width.toFixed(1)}); }
  vec3 chance(vec2 cell) { return fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9)))) * 43758.5453); }

  /** Smooths what is left and what is loose between cells of one kind, and the path and its strokes within one lane: x, y, z, w. */
  vec4 laneAt(vec2 feet, float kind) {
    vec2 spot = cellOf(feet) * vec2(${ALONG}.0, ${ACROSS}.0) - 0.5;
    vec4 cells[4];
    vec4 edges[4];
    float shares[4];
    float most = 0.0;
    float lane = 0.0;
    for (int i = 0; i < 4; i++) {
      ivec2 step = ivec2(i % 2, i / 2);
      ivec2 cell = clamp(ivec2(floor(spot)) + step, ivec2(0), ivec2(${ALONG - 1}, ${ACROSS - 1}));
      vec2 near = mix(1.0 - fract(spot), fract(spot), vec2(step));
      cells[i] = texelFetch(glazeCells, cell, 0);
      edges[i] = texelFetch(glazeEdges, cell, 0);
      shares[i] = abs(cells[i].x) == kind ? near.x * near.y + 1e-5 : 0.0;
      if (shares[i] > most) { most = shares[i]; lane = cells[i].w; }
    }
    vec3 surface = vec3(0.0);
    vec3 path = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      surface += shares[i] * vec3(cells[i].yz, 1.0);
      if (cells[i].w == lane) path += shares[i] * vec3(edges[i].zw, 1.0);
    }
    return vec4(surface.xy / max(surface.z, 1e-5), path.xy / max(path.z, 1e-5));
  }

  Glaze glazeOn(vec2 feet) {
    vec2 edge = texture2D(glazeEdges, cellOf(feet)).xy;
    float soft = max(fwidth(feet.y), 0.012);
    float grain = frostNoise(feet * 0.23);
    vec4 lane = laneAt(feet, edge.y < edge.x ? 2.0 : 1.0);
    float across = feet.y - lane.z;
    float uneven = 0.15 * (grain - 0.5) + 0.05 * sin(12.56637 * lane.w);
    float patches = 0.65 * cloudNoise(feet * 0.17 + 0.2) + 0.35 * frostNoise(feet * 0.29);
    float worn = smoothstep(patches - 0.14, patches + 0.14, 1.25 * lane.x);

    Glaze glaze;
    glaze.left = lane.x;
    glaze.side = sign(across);
    float clearEdge = edge.x + uneven;
    float blackEdge = edge.y + 0.6 * uneven;
    glaze.edge = min(clearEdge, blackEdge);
    glaze.clear = (1.0 - smoothstep(-soft, soft, clearEdge)) * worn;
    glaze.black = (1.0 - smoothstep(-soft, soft, blackEdge)) * mix(1.0, worn, 0.6);

    /** Every stroke of a brush ends in an arc; the slower the stone, the closer they lie. */
    float steady = 1.0 - smoothstep(0.12, 0.3, fwidth(lane.w));
    float swing = 2.0 * lane.w + 0.62 * across * across + 0.22 * grain + 0.10 * across;
    float stroke = fract(swing);
    float fine = frostNoise(vec2(swing * 0.21, across * 0.03));
    glaze.arcs = steady * (smoothstep(0.35, 0.96, stroke) * (1.0 - smoothstep(0.96, 1.0, stroke)) * smoothstep(0.25, 0.6, grain) + 0.7 * (fine - 0.5));
    glaze.frost = lane.y * smoothstep(0.0, 0.8, lane.w + 0.5 * grain - 0.2) * clamp(1.15 * glaze.arcs + 0.5 * smoothstep(0.52, 0.75, grain), 0.0, 1.0) * step(glaze.edge, 0.0);
    glaze.lean = vec2(-0.16 * steady * (fine - 0.5), 0.0) + 0.07 * (vec2(cloudNoise(feet * 0.05), cloudNoise(feet * 0.05 + 0.5)) - 0.5);
    return glaze;
  }

  /** Stacks of flat bubbles, frozen in one above the other as they rose; from the drone the deeper ones slide away. */
  float trappedBubbles(vec2 feet, vec2 slant) {
    float white = 0.0;
    for (int deep = 3; deep >= 0; deep--) {
      float down = 0.12 + 0.26 * float(deep);
      vec2 at = (feet - slant * down) / 1.15;
      vec2 cell = floor(at);
      vec3 luck = chance(cell);
      if (luck.z > 0.62) continue;
      vec2 drift = 0.09 * float(deep) * (chance(cell + 7.0 + float(deep)).xy - 0.5);
      float size = (0.05 + 0.52 * luck.z * luck.z) * (1.0 - 0.17 * float(deep));
      float away = length(at - cell - 0.28 - 0.44 * luck.xy + drift);
      float disc = 1.0 - smoothstep(size - 0.02, size, away);
      float rim = disc * smoothstep(size - 0.06, size - 0.015, away);
      white = mix(white, (0.34 + 0.60 * rim) * exp(-0.8 * down), disc);
    }
    return white;
  }

  /** Light that slides over polished ice in slanted bands, and a glint here and there. */
  float sheenOn(vec2 feet, vec2 slant) {
    float band = cloudNoise(vec2((feet.x + 0.75 * feet.y + 2.0 * slant.x) * 0.043, 0.37 + 0.004 * feet.y));
    vec2 at = feet / 1.7;
    vec3 luck = chance(floor(at));
    vec2 away = abs(fract(at) - 0.2 - 0.6 * luck.xy) * 1.7;
    float star = max(0.0, 1.0 - 5.0 * (away.x + away.y) - 160.0 * away.x * away.y) * step(luck.z, 0.34);
    return 0.5 * smoothstep(0.52, 0.70, band) + 7.0 * star * star;
  }

  /** Polished ice is clear: blue in its depth on red's lanes, and on gold's the dark lake with whatever is frozen over it. */
  vec3 glazeOver(vec3 ice, Glaze glaze, vec2 feet, vec2 slant) {
    vec2 cracks = cracksAndPlanes(feet - 0.4 * slant);
    vec2 deeper = cracksAndPlanes(feet * 0.8 + 11.0 - 1.4 * slant);
    vec3 blue = mix(vec3(0.020, 0.135, 0.27), vec3(0.065, 0.28, 0.44), smoothstep(0.3, 0.7, cloudNoise(feet * 0.045)));
    blue += vec3(0.42, 0.56, 0.60) * (0.8 * cracks.x + 0.22 * cracks.y) + vec3(0.10, 0.20, 0.22) * (0.5 * deeper.x + 0.3 * deeper.y);
    vec3 lake = mix(vec3(0.003, 0.010, 0.017), vec3(0.010, 0.045, 0.060), smoothstep(0.35, 0.7, cloudNoise(feet * 0.05 - 0.03 * slant)));
    lake += vec3(0.42, 0.56, 0.60) * (0.45 * cracks.x + 0.05 * cracks.y) + vec3(0.04, 0.09, 0.10) * deeper.x;
    lake += vec3(0.62, 0.80, 0.86) * trappedBubbles(feet, slant);
    return mix(mix(ice, blue, glaze.clear), lake, glaze.black);
  }
`;
