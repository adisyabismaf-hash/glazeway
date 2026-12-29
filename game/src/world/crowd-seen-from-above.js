// People from the fair: some warm their hands at the fires, others lean on the boards to watch the stones come in.
import { Matrix4, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { randomFrom } from '../core/random-from-a-seed.js';
import { SHEET } from '../ice/sheet-measurements.js';
import { startSewing } from '../picture/low-poly-tailor.js';
import { FIRES } from './braziers.js';
import { giveAFace, knitAHat } from './players-seen-from-above.js';
import { COATS, printTheCoats } from './printed-jackets-and-coats.js';
import { snowHeight } from './snowbanks.js';

/** People are kept in stretches of the sheet this long, so that the ones out of the picture cost nothing. */
const STRETCH = 26;
/** No plain red or gold here: those belong to the teams. */
const DYES = ['#2f5d50', '#39507c', '#6b4a6e', '#7d6a52', '#3a6f7c', '#8b8f96', '#4b5a37', '#584038', '#5f7aa0'];
const WOOLS = ['#ede3cf', '#7fb0b8', '#c98a54', '#4c6d9a', '#9fae72', '#b58aa8', '#dfe6ee', '#546d5c'];
const SKINS = ['#e3ae88', '#c58d68', '#9a6a4b', '#6f4a35', '#efc3a2'];
const FURS = ['#6d4c35', '#8d6b4c', '#3d3330', '#a89880'];
const LEATHER = '#3a2a22';

const HATS = {
  bobble: (cloth, random, { wool, trim, coat }) => knitAHat(cloth, [0.05, 5.17, 0], { crown: wool, stripe: trim, bobble: random() < 0.7 ? trim : coat, size: 0.36 }),
  fur(cloth, random) {
    const fur = random.oneOf(FURS);
    const tufts = (height, j) => 1 + 0.05 * Math.sin(j * 2.9 + height * 5);
    cloth.ball({ at: [0.05, 5.22, 0], size: [0.43, 0.29, 0.41], sides: 18, rings: 7, from: -0.5, paint: fur, swell: tufts });
    cloth.ball({ at: [0.04, 5.42, 0], size: [0.27, 0.15, 0.26], sides: 14, rings: 4, paint: LEATHER });
    for (const side of [-1, 1]) cloth.ball({ at: [0.03, 4.98, side * 0.30], size: [0.15, 0.24, 0.08], sides: 8, rings: 5, paint: fur });
  },
  hood(cloth, random, { coat }) {
    const fur = random.oneOf(FURS);
    cloth.ball({ at: [-0.05, 5.10, 0], size: [0.40, 0.45, 0.39], sides: 16, rings: 8, from: -0.7, paint: coat });
    const rim = Array.from({ length: 13 }, (_, i) => [0.20, 5.08 + Math.sin((i / 12) * Math.PI * 2) * 0.36, Math.cos((i / 12) * Math.PI * 2) * 0.33]);
    cloth.tube({ path: rim, wide: 0.075, side: [1, 0, 0], sides: 7, rings: 22, paint: fur, roundEnds: false });
  },
};

/** What makes one coat different from the next: buttons, a belt, the loose end of a scarf, a bag, a hot drink. */
function addTheDetails(cloth, random, { coat, wool, trim, hand, wide }) {
  for (let i = 0; i < 4; i++) cloth.ball({ at: [0.43 + 0.012 * i, 4.05 - i * 0.38, 0.05], size: 0.034, sides: 6, rings: 3, paint: wool });
  if (random() < 0.5) cloth.tube({ path: [[0, 2.96, 0], [0, 3.12, 0]], wide: 0.575 * wide, deep: 0.455, sides: 16, rings: 2, paint: LEATHER, roundEnds: false });
  if (random() < 0.6) {
    const side = random.oneOf([-1, 1]);
    cloth.tube({ path: [[0.28, 4.62, side * 0.15], [0.47, 4.22, side * 0.20], [0.49, 3.62, side * 0.22]], wide: 0.10, deep: 0.035, sides: 8, rings: 12, paint: (t) => (Math.floor(t * 12) % 3 ? trim : wool) });
  }
  if (random() < 0.28) {
    cloth.ball({ at: [-0.52, 3.72, 0], size: [0.24, 0.50, 0.40], sides: 12, rings: 7, paint: random.oneOf(DYES) });
    for (const side of [-1, 1]) cloth.tube({ path: [[-0.42, 4.1, side * 0.32], [-0.02, 4.56, side * 0.36], [0.42, 4.0, side * 0.34]], wide: 0.06, deep: 0.03, sides: 6, rings: 8, paint: LEATHER });
  }
  if (random() < 0.45) cloth.tube({ path: [[hand[0] + 0.12, hand[1] - 0.02, hand[2]], [hand[0] + 0.12, hand[1] + 0.22, hand[2]]], wide: 0.10, sides: 10, rings: 2, paint: (t) => (t > 0.9 ? '#4a2a1a' : '#efe6d6'), roundEnds: false });
}

/** Sews one standing person facing along x, with both hands held out by reaching (0 at the sides, 1 to the fire). */
function sewABystander(cloth, random, reaching) {
  const coat = random.oneOf(DYES);
  const wool = random.oneOf(WOOLS);
  const trim = random.oneOf(WOOLS);
  const { body, sleeve } = COATS[random.oneOf(['plain', 'checked', 'checked', 'quilted'])];
  const wide = random.between(0.92, 1.14);
  let hand = null;
  for (const side of [-1, 1]) {
    cloth.tube({ path: [[0, 0.1, side * 0.2], [0, 1.6, side * 0.2], [0, 2.5, side * 0.17]], wide: [0.15, 0.18, 0.2], sides: 7, rings: 3, paint: '#252b38' });
    cloth.ball({ at: [0.1, 0.12, side * 0.21], size: [0.32, 0.15, 0.16], sides: 8, rings: 4, paint: '#2d2623' });
    const shoulder = [0.04, 4.22, side * 0.60 * wide];
    const elbow = [0.10 + 0.32 * reaching, 3.42, side * (0.86 * wide - 0.08 * reaching)];
    hand = [0.12 + 1.02 * reaching, 2.75 + 0.75 * reaching, side * (0.80 - 0.46 * reaching)];
    cloth.tube({ path: [shoulder, elbow, hand], wide: [0.21, 0.19, 0.15], sides: 10, rings: 14, paint: (t) => (t > 0.88 ? trim : coat), pattern: sleeve });
    cloth.ball({ at: [hand[0] + 0.08 * reaching, hand[1] - 0.02, hand[2]], size: 0.13, sides: 7, rings: 5, paint: wool });
  }
  cloth.tube({
    path: [[0, 1.95, 0], [0, 2.8, 0], [0, 3.7, 0], [0.02, 4.36, 0], [0.04, 4.58, 0]], wide: [0.62 * wide, 0.54 * wide, 0.60 * wide, 0.66 * wide, 0.32],
    deep: [0.50, 0.42, 0.44, 0.40, 0.26], sides: 16, rings: 12, paint: coat, pattern: body,
  });
  cloth.tube({ path: [[0, 1.92, 0], [0, 2.12, 0]], wide: 0.635 * wide, deep: 0.515, sides: 16, rings: 2, paint: trim, roundEnds: false });
  addTheDetails(cloth, random, { coat, wool, trim, hand, wide });
  cloth.ball({ at: [0.05, 4.70, 0], size: [0.36, 0.17, 0.39], sides: 12, rings: 6, paint: (height, turn) => (Math.floor(turn * 12) % 4 === 0 ? wool : trim) });
  const skin = random.oneOf(SKINS);
  cloth.ball({ at: [0.08, 5.06, 0], size: [0.31, 0.34, 0.28], sides: 10, rings: 7, paint: skin });
  giveAFace(cloth, [0.08, 5.02, 0], { wide: 0.28, deep: 0.31, skin });
  HATS[random.oneOf(['bobble', 'bobble', 'bobble', 'fur', 'hood'])](cloth, random, { coat, wool, trim });
}

function whereTheyStand(random) {
  const people = [];
  for (const [x, z] of FIRES) {
    const start = random() * 6;
    const round = 6;
    for (let i = 0; i < round; i++) {
      if (random() < 0.12) continue;
      const angle = start + (i / round) * Math.PI * 2 + random.between(-0.2, 0.2);
      const away = random.between(1.95, 2.35);
      const at = { x: x + Math.cos(angle) * away * 1.25, z: z + Math.sin(angle) * away };
      if (Math.abs(at.z) < SHEET.halfWidth + 1.2) continue;
      people.push({ ...at, facing: Math.atan2(z - at.z, x - at.x), reaching: random.between(0.55, 1) });
    }
  }
  for (let x = -128; x < 15; x += random.between(1.7, 7.2)) {
    const side = random() < 0.5 ? -1 : 1;
    const z = side * (SHEET.halfWidth + random.between(1.45, 2.3));
    if (FIRES.some(([fx, fz]) => Math.hypot(fx - x, fz - z) < 4.2)) continue;
    people.push({ x, z, facing: (-side * Math.PI) / 2 + random.between(-0.5, 0.5), reaching: random.between(0, 0.7) });
  }
  return people;
}

export function gatherTheCrowd({ scene }) {
  const random = randomFrom(31);
  const wool = new MeshStandardMaterial({ map: printTheCoats(), vertexColors: true, roughness: 0.85, envMapIntensity: 0.5 });
  const groups = new Map();
  for (const { x, z, facing, reaching } of whereTheyStand(random)) {
    const near = Math.floor(x / STRETCH);
    if (!groups.has(near)) groups.set(near, startSewing());
    const cloth = groups.get(near);
    const tall = random() < 0.16 ? random.between(0.62, 0.74) : random.between(0.94, 1.07);
    const place = new Matrix4().makeTranslation(x, snowHeight(x, z) - 0.06, z);
    cloth.put(place.multiply(new Matrix4().makeRotationY(-facing)).scale(new Vector3(tall, tall, tall)));
    sewABystander(cloth, random, reaching);
  }
  for (const cloth of groups.values()) {
    const group = new Mesh(cloth.finish(), wool);
    group.castShadow = true;
    group.receiveShadow = true;
    scene.add(group);
  }
}
