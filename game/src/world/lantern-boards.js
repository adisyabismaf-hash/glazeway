// The boards round the sheet, with a paper lantern hung over them every few steps.
import { Color, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { SHEET } from '../ice/sheet-measurements.js';
import { randomFrom } from '../core/random-from-a-seed.js';
import { startSewing } from '../picture/low-poly-tailor.js';
import { snowHeight } from './snowbanks.js';

const THICK = 0.2;
const TALL = 0.62;
const PLANK = 7.3;
const LANTERN_EVERY = 9.2;
const LANTERN_HEIGHT = 2.5;
const WOODS = ['#a8743f', '#9a6737', '#b4804a', '#8f5f34'];

function nailTheBoards(random) {
  const boards = startSewing();
  const plank = (x, z, long, turned) => {
    const wood = random.oneOf(WOODS);
    const size = turned ? [THICK, TALL, long - 0.05] : [long - 0.05, TALL, THICK];
    boards.board({ at: [x, TALL / 2, z], size, paint: '#23406b', top: wood });
    boards.board({ at: [x, TALL + 0.035, z], size: turned ? [THICK + 0.1, 0.07, long - 0.05] : [long - 0.05, 0.07, THICK + 0.1], paint: wood });
  };
  const beside = SHEET.halfWidth + THICK / 2;
  for (let x = SHEET.farBackboard + PLANK / 2; x < SHEET.backboard; x += PLANK) for (const side of [-1, 1]) plank(x, side * beside, PLANK, false);
  for (const x of [SHEET.farBackboard - THICK / 2, SHEET.backboard + THICK / 2]) for (const z of [-5, 0, 5]) plank(x, z, 5.1, true);
  return boards;
}

function paperLantern() {
  const paper = startSewing();
  const lit = ['#ffffff', '#ffe9c4'];
  paper.ball({ at: [0, 0, 0], size: [0.33, 0.30, 0.33], sides: 16, rings: 8, paint: (height, turn) => (height > 0.93 ? '#5a2a10' : lit[Math.floor(turn * 16) % 2]) });
  return paper.finish();
}

export function hangTheLanterns({ scene, lamps }) {
  const random = randomFrom(73);
  const boards = nailTheBoards(random);
  const places = [];
  let count = 0;
  for (let x = SHEET.backboard - 6.6; x > SHEET.farBackboard; x -= LANTERN_EVERY / 2) {
    const side = count++ % 2 ? 1 : -1;
    places.push([x, LANTERN_HEIGHT, side * (SHEET.halfWidth + 0.62)]);
  }
  for (const [x, , z] of places) {
    const side = Math.sign(z);
    const ground = snowHeight(x, z + side * 0.5) - 0.2;
    const foot = z + side * 0.62;
    boards.tube({ path: [[x, ground, foot], [x, 2.4, foot], [x, 3.05, foot - side * 0.2], [x, 3.12, z]], wide: 0.055, paint: '#2a2523', sides: 6, rings: 9 });
    boards.ball({ at: [x, LANTERN_HEIGHT + 0.36, z], size: [0.13, 0.09, 0.13], sides: 8, rings: 3, paint: '#2a2523' });
  }
  const wood = new Mesh(boards.finish(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.72, envMapIntensity: 0.5 }));
  wood.castShadow = true;
  wood.receiveShadow = true;

  const glow = new Color('#ffb257');
  const paper = new InstancedMesh(paperLantern(), new MeshBasicMaterial({ vertexColors: true, color: glow.clone().multiplyScalar(4.2), fog: false }), places.length);
  places.forEach((at, i) => {
    paper.setMatrixAt(i, new Matrix4().makeTranslation(...at));
    lamps.push({ at, size: 0.34, colour: glow, brightness: 11 });
  });
  paper.castShadow = true;
  scene.add(wood, paper);
}
