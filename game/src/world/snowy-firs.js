// Firs under snow. From above each one is a stack of ragged stars, white on the boughs and dark green between them.
import { InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { randomFrom } from '../core/random-from-a-seed.js';
import { startSewing } from '../picture/low-poly-tailor.js';
import { snowHeight } from './snowbanks.js';

const SHAPES = 3;
/** Trees are kept in stretches of the sheet this long, so that the ones out of the picture cost nothing. */
const STRETCH = 18;
const GREENS = ['#2c6350', '#357059', '#265547', '#3d7a5e'];
const SNOWS = ['#f4f7fb', '#e3ebf5', '#fbfcfe', '#d7e3f0'];
/** Half of a bough seen from above: how far out each corner lies, and how far to the side, as shares of its length. */
const RAGGED_EDGE = [[0.30, 0.20], [0.46, 0.13], [0.64, 0.17], [0.78, 0.075]];

/** One ring of boughs. Every bough bends down towards its tip and has ragged sides. */
function ringOfBoughs(fir, random, { height, reach, droop, boughs, colours, lift = 0, width = 1 }) {
  const turn = random() * Math.PI * 2;
  for (let i = 0; i < boughs; i++) {
    const angle = turn + ((i + random.between(-0.2, 0.2)) / boughs) * Math.PI * 2;
    const long = reach * random.between(0.78, 1.10);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const sag = droop * random.between(0.85, 1.2);
    const at = (out, side) => new Vector3(c * out * long - s * side * long, height + lift - sag * out ** 1.6 - Math.abs(side) * long * 0.32, s * out * long + c * side * long);
    const colour = random.oneOf(colours);
    const side = (sign) => RAGGED_EDGE.map(([out, away]) => at(out, sign * away * width * random.between(0.8, 1.2)));
    const root = at(0.02, 0);
    const spine = [root, at(0.38, 0), at(0.70, 0)];
    const tip = at(1, 0);
    const face = (...corners) => fir.triangle(...corners.map((corner) => fir.point(corner, colour)));
    for (const sign of [-1, 1]) {
      const [a, b, d, e] = side(sign);
      const triangles = [[root, spine[1], a], [spine[1], b, a], [spine[1], spine[2], b], [spine[2], d, b], [spine[2], e, d], [spine[2], tip, e]];
      for (const [p, q, r] of triangles) if (sign < 0) face(p, q, r); else face(p, r, q);
    }
  }
}

function growAFir(seed, { tiers, boughs }) {
  const random = randomFrom(seed);
  const fir = startSewing();
  fir.tube({ path: [[0, 0, 0], [0, 2.2, 0]], wide: 0.17, paint: '#55402f', sides: 6, rings: 1, roundEnds: false });
  for (let tier = 0; tier < tiers; tier++) {
    const up = tier / (tiers - 1);
    const reach = 2.75 * (1 - up) ** 0.9 + 0.36;
    const ring = { height: 1.55 + up * 5.7, reach, droop: 0.58 * reach, boughs: Math.round(boughs * (1 - 0.42 * up)) };
    ringOfBoughs(fir, random, { ...ring, width: 1.25, colours: GREENS });
    ringOfBoughs(fir, random, { ...ring, reach: reach * 0.92, lift: 0.11, colours: SNOWS });
  }
  fir.ball({ at: [0, 7.35, 0], size: [0.13, 0.42, 0.13], sides: 6, rings: 4, paint: '#f4f7fb' });
  return fir.finish();
}

function placesForFirs(random) {
  const places = [];
  for (let x = -172; x < 58; x += 3.2) {
    for (const side of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        if (random() < (row === 0 ? 0.5 : 0.24)) continue;
        places.push({ x: x + random.between(-1.3, 1.3), z: side * (14.8 + row * 5.0 + random.between(-0.9, 1.5)), tall: random.between(0.76, 1.22) + row * 0.24, behind: row > 1 });
      }
    }
  }
  return places;
}

export function plantTheFirs({ scene }) {
  const random = randomFrom(12);
  const needles = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMapIntensity: 0.8, side: 2 });
  const inFront = Array.from({ length: SHAPES }, (_, i) => growAFir(100 + i, { tiers: 9, boughs: 11 }));
  const furtherBack = Array.from({ length: SHAPES }, (_, i) => growAFir(200 + i, { tiers: 6, boughs: 8 }));
  const groves = new Map();
  placesForFirs(random).forEach((place, i) => {
    const grove = [Math.floor(place.x / STRETCH), Math.sign(place.z), place.behind, i % SHAPES].join(' ');
    if (!groves.has(grove)) groves.set(grove, { shape: (place.behind ? furtherBack : inFront)[i % SHAPES], behind: place.behind, trees: [] });
    groves.get(grove).trees.push(place);
  });

  const upright = new Vector3(0, 1, 0);
  for (const { shape, behind, trees } of groves.values()) {
    const firs = new InstancedMesh(shape, needles, trees.length);
    trees.forEach(({ x, z, tall }, i) => {
      const wide = tall * random.between(0.88, 1.12);
      const turned = new Quaternion().setFromAxisAngle(upright, random() * Math.PI * 2);
      firs.setMatrixAt(i, new Matrix4().compose(new Vector3(x, snowHeight(x, z) - 0.25, z), turned, new Vector3(wide, tall, wide)));
    });
    firs.castShadow = !behind;
    firs.receiveShadow = true;
    scene.add(firs);
  }
}
