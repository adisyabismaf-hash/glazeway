// One curling stone, turned on a lathe: speckled granite, a dull striking band, a polished shoulder and a coloured handle.
import { CanvasTexture, CircleGeometry, InstancedMesh, LatheGeometry, Matrix4, MeshBasicMaterial, MeshPhysicalMaterial, SRGBColorSpace, Vector2 } from 'three';
import { randomFrom } from '../core/random-from-a-seed.js';
import { STONE } from '../ice/sheet-measurements.js';

/** Radius and height in feet, from the hollow underneath, over the band and the shoulder, to the middle of the top. */
const PROFILE = [
  [0.0, 0.035], [0.16, 0.032], [0.2, 0.006], [0.222, 0.0], [0.244, 0.006], [0.32, 0.046], [0.4, 0.092], [0.447, 0.132], [0.47, 0.172],
  [0.478, 0.2], [0.478, 0.238], [0.471, 0.268], [0.452, 0.302], [0.42, 0.332], [0.38, 0.352], [0.335, 0.364], [0.28, 0.371], [0.2, 0.374], [0.0, 0.375],
];
const ROUND = 44;
const PICTURE = 512;
const BAND = { from: 0.172, to: 0.262 };

/** Distance along the outside of the stone from the middle of its top, for each point of the profile. */
function lengthsFromTheTop() {
  const lengths = Array(PROFILE.length).fill(0);
  for (let i = PROFILE.length - 2; i >= 0; i--) lengths[i] = lengths[i + 1] + Math.hypot(PROFILE[i][0] - PROFILE[i + 1][0], PROFILE[i][1] - PROFILE[i + 1][1]);
  return lengths;
}
const LENGTHS = lengthsFromTheTop();
const FARTHEST = LENGTHS[0];

function lengthAtHeight(height) {
  const i = PROFILE.findIndex(([radius, y]) => radius > 0.46 && y >= height);
  return LENGTHS[i];
}

function turnTheGranite() {
  const stone = new LatheGeometry(PROFILE.map(([radius, height]) => new Vector2(radius, height)), ROUND);
  const uv = stone.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const angle = (Math.floor(i / PROFILE.length) / ROUND) * Math.PI * 2;
    const reach = 0.5 * (LENGTHS[i % PROFILE.length] / FARTHEST);
    uv.setXY(i, 0.5 + Math.sin(angle) * reach, 0.5 + Math.cos(angle) * reach);
  }
  return stone;
}

function ring(ctx, from, to, style) {
  const scale = PICTURE / 2 / FARTHEST;
  ctx.beginPath();
  ctx.arc(PICTURE / 2, PICTURE / 2, ((from + to) / 2) * scale, 0, Math.PI * 2);
  ctx.lineWidth = Math.abs(to - from) * scale;
  ctx.strokeStyle = style;
  ctx.stroke();
}

function pictureOf(paint) {
  const canvas = document.createElement('canvas');
  canvas.width = PICTURE;
  canvas.height = PICTURE;
  paint(canvas.getContext('2d'));
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

function speckledGranite() {
  const random = randomFrom(44);
  const bandFrom = lengthAtHeight(BAND.to);
  const bandTo = lengthAtHeight(BAND.from);
  const colour = pictureOf((ctx) => {
    ctx.fillStyle = '#5d6772';
    ctx.fillRect(0, 0, PICTURE, PICTURE);
    const grains = [['#2c323a', 5200, 2.4], ['#8c97a2', 4200, 2.2], ['#3f4851', 5200, 3.2], ['#c9d1d8', 1700, 1.6], ['#6f5f5c', 700, 2.0]];
    for (const [shade, count, size] of grains) {
      ctx.fillStyle = shade;
      for (let i = 0; i < count; i++) {
        ctx.globalAlpha = random.between(0.35, 0.95);
        ctx.fillRect(random() * PICTURE, random() * PICTURE, random.between(0.6, size), random.between(0.6, size));
      }
    }
    ctx.globalAlpha = 0.62;
    ring(ctx, bandFrom, bandTo, '#a8b2bb');
    ctx.globalAlpha = 1;
    ring(ctx, 0.292, 0.318, '#e9d9b0');
  });
  colour.colorSpace = SRGBColorSpace;
  const dullness = pictureOf((ctx) => {
    ctx.fillStyle = 'rgb(0, 46, 0)';
    ctx.fillRect(0, 0, PICTURE, PICTURE);
    ring(ctx, bandFrom, bandTo, 'rgb(0, 176, 0)');
  });
  return new MeshPhysicalMaterial({ map: colour, roughnessMap: dullness, roughness: 1, clearcoat: 0.55, clearcoatRoughness: 0.08, envMapIntensity: 1.5 });
}

/** Greys that dim the colour each stone gives its handle: the cap is a shade darker than the grip that stands on it. */
const CAP_SHADE = '#cfcfcf';
const GRIP_SHADE = '#ffffff';

/** The grip rises at the back of the cap and reaches out over the granite in front, so from above it is no slot in a disc. */
function castTheHandle(startSewing) {
  const handle = startSewing();
  handle.ball({ at: [0, 0.366, 0], size: [0.292, 0.058, 0.292], sides: 32, rings: 7, from: 0, paint: CAP_SHADE });
  handle.tube({
    path: [[-0.18, 0.39, 0], [-0.185, 0.50, 0], [-0.09, 0.585, 0], [0.10, 0.605, 0], [0.33, 0.575, 0]],
    wide: [0.095, 0.082, 0.072, 0.066, 0.052], deep: [0.06, 0.052, 0.044, 0.04, 0.034], side: [0, 0, 1], sides: 14, rings: 18, paint: GRIP_SHADE,
  });
  return handle.finish();
}

const RIM = 0.075;

/**
 * In play stones are drawn a little over their size, and the cap wider still, so that the colour of the team shows from high above;
 * two that touch then have caps that just meet. Where stones lie and when they touch is never changed.
 */
export const STONES_IN_PLAY = { size: 1.15, cap: 1.42 };

export const makeStonesOf = ({ size, cap }) => (startSewing) => {
  const [granite, handle] = [turnTheGranite().scale(size, size, size), castTheHandle(startSewing).scale(size * cap, size, size * cap)];
  return {
    granite: { shape: granite, material: speckledGranite() },
    handle: { shape: handle, material: new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.8 }) },
  };
};

/** A dark disc under every stone that shows as its rim. */
export const rimTheStonesOf = ({ size }) => ({ scene }) => {
  const rims = new InstancedMesh(new CircleGeometry((STONE.radius + RIM) * size, 48).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#04101f' }), 16);
  rims.frustumCulled = false;
  scene.add(rims);
  const place = new Matrix4();
  return {
    update({ match: { stones } }) {
      rims.count = Math.min(16, stones.length);
      for (let i = 0; i < rims.count; i++) rims.setMatrixAt(i, place.makeTranslation(stones[i].x, 0.04, stones[i].y));
      rims.instanceMatrix.needsUpdate = true;
    },
  };
};
