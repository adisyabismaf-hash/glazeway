// Snow heaped along the sheet: a low bank against the boards, a trodden path where people stand, and drifts behind it.
import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, Sphere, Vector3 } from 'three';
import { SHEET } from '../ice/sheet-measurements.js';
import { iceTextureShader } from '../picture/pebble-cracks-and-bubbles.js';
import { lampShader } from '../picture/lamp-reflections-on-ice.js';

const ROWS_IN_A_STRETCH = 40;
const BOARD = 0.26;
const EDGES = { left: SHEET.farBackboard - BOARD, right: SHEET.backboard + BOARD, side: SHEET.halfWidth + BOARD };

function lattice(i, j) {
  const mixed = Math.imul(i * 374761393 + j * 668265263, 1274126177);
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise from 0 to 1 over the whole landscape. */
export function rolling(x, z) {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const ease = (t) => t * t * (3 - 2 * t);
  const [u, v] = [ease(x - i), ease(z - j)];
  return (lattice(i, j) * (1 - u) + lattice(i + 1, j) * u) * (1 - v) + (lattice(i, j + 1) * (1 - u) + lattice(i + 1, j + 1) * u) * v;
}

const eased = (from, to, value) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export function feetFromTheBoards(x, z) {
  const past = Math.max(EDGES.left - x, x - EDGES.right);
  const beside = Math.abs(z) - EDGES.side;
  return past > 0 || beside > 0 ? Math.hypot(Math.max(past, 0), Math.max(beside, 0)) : Math.max(past, beside);
}

/** How high the snow lies. People, fires and trees ask this to stand on it. */
export function snowHeight(x, z) {
  const out = feetFromTheBoards(x, z);
  if (out < 0) return -0.4;
  const bank = 0.52 * Math.exp(-(((out - 0.42) / 0.40) ** 2)) * (0.45 + 1.0 * rolling(x * 0.7, z * 0.7 + 9));
  const trodden = 0.10 * rolling(x * 2.6, z * 2.6) + 0.07 * rolling(x * 5.3 + 4, z * 5.3) - 0.04;
  const drift = eased(3.6, 9.5, out) * (1.2 + 1.9 * rolling(x * 0.16 + 3, z * 0.16) + 0.5 * rolling(x * 0.5, z * 0.5));
  return bank + trodden * eased(0.7, 1.4, out) * (1 - 0.7 * eased(4.5, 8, out)) + drift;
}

function gridLines() {
  const outwards = [-0.12, 0.02, 0.14, 0.27, 0.4, 0.53, 0.67, 0.84, 1.03, 1.24, 1.46, 1.7, 1.95, 2.2, 2.46, 2.73, 3.0, 3.3, 3.6, 4.0, 4.5, 5.1, 5.9, 7, 8.5, 10.5, 13.5, 18, 25, 36, 52];
  const across = [...outwards.map((out) => -(EDGES.side + out)).reverse(), -4, 0, 4, ...outwards.map((out) => EDGES.side + out)];
  const lengthwise = [];
  for (let x = -176; x < 62; x += x > -44 && x < 20 ? 0.34 : 1.15) lengthwise.push(x);
  return { across, lengthwise };
}

/** The whole landscape as one surface, cut into stretches so that only the ones in the picture are drawn. */
function snowField() {
  const { across, lengthwise } = gridLines();
  const points = [];
  const colours = [];
  const corners = [];
  const fresh = new Color('#f3f6fb');
  const worn = new Color('#c3ccd9');
  const mixed = new Color();
  for (const x of lengthwise) {
    for (const z of across) {
      const out = feetFromTheBoards(x, z);
      points.push(x, snowHeight(x, z), z);
      const footfall = eased(0.8, 1.6, out) * (1 - eased(3.0, 4.4, out)) * eased(0.35, 0.75, rolling(x * 0.5 + 20, z * 1.3));
      mixed.copy(fresh).lerp(worn, 0.75 * footfall + 0.2 * (1 - rolling(x * 3.1, z * 3.1)) * eased(0.8, 1.5, out) * (1 - eased(3, 5, out)));
      colours.push(mixed.r, mixed.g, mixed.b);
    }
  }
  const row = across.length;
  for (let i = 0; i < lengthwise.length - 1; i++) {
    for (let j = 0; j < row - 1; j++) {
      const at = i * row + j;
      corners.push(at, at + 1, at + row, at + row, at + 1, at + row + 1);
    }
  }
  const field = new BufferGeometry();
  field.setAttribute('position', new Float32BufferAttribute(points, 3));
  field.setAttribute('color', new Float32BufferAttribute(colours, 3));
  field.setIndex(corners);
  field.computeVertexNormals();

  const stretches = [];
  for (let from = 0; from < lengthwise.length - 1; from += ROWS_IN_A_STRETCH) {
    const to = Math.min(lengthwise.length - 1, from + ROWS_IN_A_STRETCH);
    const stretch = new BufferGeometry();
    for (const name of ['position', 'color', 'normal']) stretch.setAttribute(name, field.attributes[name]);
    stretch.setIndex(corners.slice(from * (row - 1) * 6, to * (row - 1) * 6));
    const [start, end] = [lengthwise[from], lengthwise[to]];
    stretch.boundingSphere = new Sphere(new Vector3((start + end) / 2, 2, 0), Math.hypot((end - start) / 2, across.at(-1), 4));
    stretches.push(stretch);
  }
  return stretches;
}

export function heapTheSnow({ scene, iceTextures, lampUniforms }) {
  const snow = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.7 });
  snow.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, iceTextures, lampUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 feet;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfeet = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 feet;\n${iceTextureShader}\n${lampShader}`)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        vec2 crumbs = pebbleSlope(feet.xz * 0.62) * 0.9 + vec2(frostNoise(feet.xz * 0.16 + 0.004) - frostNoise(feet.xz * 0.16 - 0.004), frostNoise(feet.zx * 0.16 + 0.004) - frostNoise(feet.zx * 0.16 - 0.004)) * 1.3;
        vec3 ground = inverseTransformDirection(normal, viewMatrix);
        normal = normalize((viewMatrix * vec4(normalize(ground - vec3(crumbs.x, 0.0, crumbs.y)), 0.0)).xyz);`)
      .replace('#include <emissivemap_fragment>', /* glsl */`
        totalEmissiveRadiance += diffuseColor.rgb * lampGlowOn(feet, inverseTransformDirection(normal, viewMatrix));`);
  };
  for (const stretch of snowField()) {
    const heap = new Mesh(stretch, snow);
    heap.receiveShadow = true;
    heap.castShadow = true;
    scene.add(heap);
  }
}
