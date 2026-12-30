// Curlers, built to be read from above: wide shoulders, elbows out, both arms on the broom, a knit hat, trim in the team's colour.
import { Group, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { TEAMS } from '../match/match-state.js';
import { startSewing } from '../picture/low-poly-tailor.js';
import { JACKET, printTheJacket, TROUSERS } from './printed-jackets-and-coats.js';
import { scoreOfEnds } from '../match/count-the-end.js';

const BONES = { upperArm: 1.08, foreArm: 1.10, thigh: 1.30, shin: 1.38, broom: 4.0 };
/** Half the length of a stroke, in feet. */
const STROKE = 0.5;
const BOOTS = '#26262b';
const GLOVES = '#23262f';
const SKIN = '#dba27c';

/** A knitted hat: ribs all round, a turned-up cuff, a stripe and a bobble. */
export function knitAHat(shape, at, { crown, stripe, bobble, size = 0.4 }) {
  const [x, y, z] = at;
  const ribs = (height, j) => 1 + 0.045 * (j % 2 ? 1 : -1) * (1 - height * 0.6);
  shape.ball({ at: [x, y, z], size: [size, size * 0.92, size * 0.96], sides: 22, rings: 9, from: -0.12, swell: ribs, paint: (height) => (height > 0.42 && height < 0.7 ? stripe : crown) });
  shape.ball({ at: [x, y - size * 0.02, z], size: [size * 1.1, size * 0.3, size * 1.06], sides: 22, rings: 5, from: -0.8, swell: ribs, paint: stripe });
  shape.ball({ at: [x, y + size * 1.02, z], size: size * 0.34, sides: 9, rings: 5, paint: bobble, swell: (height, j) => 1 + 0.12 * Math.sin(j * 2.4 + height * 9) });
}

/** Puffs a sleeve or a back into quilted rolls. */
const quilted = (values, rolls, puff = 0.07) => {
  const many = [];
  const steps = rolls * 4;
  for (let i = 0; i <= steps; i++) {
    const spot = (i / steps) * (values.length - 1);
    const low = Math.min(values.length - 2, Math.floor(spot));
    const plain = values[low] + (values[low + 1] - values[low]) * (spot - low);
    many.push(plain * (1 - puff + 2 * puff * Math.abs(Math.sin((i / 4) * Math.PI))));
  }
  return many;
};

/** Two eyes and a nose on a head that looks along x. */
export function giveAFace(shape, [x, y, z], { wide, deep, skin }) {
  for (const side of [-1, 1]) shape.ball({ at: [x + deep * 0.90, y + 0.03, z + side * wide * 0.36], size: [0.03, 0.05, 0.036], sides: 6, rings: 4, paint: '#1d1a1c' });
  shape.ball({ at: [x + deep * 1.02, y - 0.05, z], size: [0.07, 0.055, 0.05], sides: 7, rings: 4, paint: skin });
}

/** The part that does not bend: hips, a leaning back with its number and a dark yoke across the shoulders, scarf, head and hat. */
function sewTheBody({ jacket, trim, piping }, pattern) {
  const body = startSewing();
  const back = [[-0.42, 2.38, 0], [-0.05, 2.80, 0], [0.62, 3.26, 0], [1.14, 3.52, 0], [1.44, 3.60, 0]];
  body.tube({
    path: back, wide: quilted([0.47, 0.52, 0.66, 0.80, 0.52], 6), deep: quilted([0.38, 0.42, 0.47, 0.42, 0.26], 6, 0.05), sides: 20, rings: 40, pattern,
  });
  body.ball({ at: [-0.34, 2.36, 0], size: [0.44, 0.40, 0.48], sides: 12, rings: 7, paint: TROUSERS });
  body.ball({ at: [1.52, 3.66, 0], size: [0.31, 0.22, 0.33], sides: 14, rings: 6, paint: piping });
  body.ball({ at: [1.86, 3.86, 0], size: [0.33, 0.35, 0.29], sides: 12, rings: 8, paint: SKIN });
  body.put(new Matrix4().makeTranslation(1.86, 3.86, 0).multiply(new Matrix4().makeRotationZ(-0.36)));
  giveAFace(body, [0, 0, 0], { wide: 0.29, deep: 0.33, skin: SKIN });
  body.put(new Matrix4().makeTranslation(1.80, 3.96, 0).multiply(new Matrix4().makeRotationZ(-0.42)));
  knitAHat(body, [0, 0, 0], { crown: jacket, stripe: trim, bobble: piping });
  return body.finish();
}

function sewALimb(length, wide, pattern, rolls) {
  const limb = startSewing();
  limb.tube({ path: [[0, 0, 0], [0, length, 0]], wide: rolls ? quilted(wide, rolls) : wide, sides: 12, rings: rolls ? rolls * 4 : 6, pattern });
  return limb;
}

function sewTheForeArm() {
  const { foreArm } = BONES;
  const arm = sewALimb(foreArm * 0.82, [0.205, 0.165], JACKET.foreSleeve, 3);
  arm.ball({ at: [0, foreArm * 0.97, 0], size: [0.165, 0.20, 0.175], sides: 10, rings: 7, paint: GLOVES });
  return arm.finish();
}

function sewTheShin() {
  const { shin } = BONES;
  const leg = sewALimb(shin * 0.86, [0.20, 0.165], JACKET.leg);
  leg.ball({ at: [0.17, shin * 0.96, 0], size: [0.40, 0.17, 0.185], sides: 12, rings: 6, paint: BOOTS });
  leg.ball({ at: [0.17, shin * 1.04, 0], size: [0.42, 0.07, 0.195], sides: 12, rings: 4, paint: '#d8dde4' });
  return leg.finish();
}

function carveTheBroom({ stone, trim }) {
  const broom = startSewing();
  broom.tube({ path: [[0, 0.1, 0], [0, BONES.broom, 0]], wide: 0.052, sides: 8, rings: 20, paint: (t) => (t > 0.86 || (t > 0.16 && t < 0.22) ? '#20242c' : t > 0.22 && t < 0.30 ? stone : '#f1e4c8') });
  return { shaft: broom.finish(), head: headOfTheBroom(stone, trim) };
}

function headOfTheBroom(stone, trim) {
  const head = startSewing();
  head.board({ at: [0, 0.055, 0], size: [0.30, 0.07, 0.86], paint: '#f7f3e8' });
  head.board({ at: [0, 0.125, 0], size: [0.24, 0.08, 0.78], paint: stone, top: stone });
  head.board({ at: [0, 0.17, 0], size: [0.10, 0.05, 0.40], paint: trim });
  return head.finish();
}

/** A team has two jackets, for the lead and the second; the skip wears the lead's with other words on it. */
const wardrobes = new Map();
function wardrobeOf(team, isSkip) {
  const name = `${team} ${isSkip}`;
  if (!wardrobes.has(name)) {
    const colours = TEAMS[team];
    wardrobes.set(name, {
      cloth: new MeshStandardMaterial({ map: printTheJacket(team, isSkip), vertexColors: true, roughness: 0.78, envMapIntensity: 0.55 }),
      bodies: { lead: sewTheBody(colours, JACKET.back.lead), second: sewTheBody(colours, JACKET.back.second) },
      upperArm: sewALimb(BONES.upperArm, [0.27, 0.22], JACKET.upperSleeve, 3).finish(),
      foreArm: sewTheForeArm(),
      thigh: sewALimb(BONES.thigh, [0.27, 0.21], JACKET.leg).finish(),
      shin: sewTheShin(),
      broom: carveTheBroom(colours),
    });
  }
  return wardrobes.get(name);
}

/** Where a joint between two bones goes, bent towards the way given. */
function jointBetween(from, to, first, second, bend) {
  const way = to.clone().sub(from);
  const distance = Math.min(first + second - 0.001, Math.max(Math.abs(first - second) + 0.001, way.length()));
  way.normalize();
  const outwards = bend.clone().addScaledVector(way, -bend.dot(way)).normalize();
  const along = (first * first - second * second + distance * distance) / (2 * distance);
  return from.clone().addScaledVector(way, along).addScaledVector(outwards, Math.sqrt(Math.max(0, first * first - along * along)));
}

const axes = [new Vector3(), new Vector3(), new Vector3()];
const frame = new Matrix4();
/** Lays a limb, sewn upwards from its own zero, from one joint to the next. toes says where its front points. */
function layLimb(limb, from, to, toes) {
  const [front, up, side] = axes;
  up.copy(to).sub(from).normalize();
  front.copy(toes).addScaledVector(up, -toes.dot(up)).normalize();
  side.crossVectors(front, up);
  limb.position.copy(from);
  limb.quaternion.setFromRotationMatrix(frame.makeBasis(front, up, side));
}

/** place is what the back of the jacket says, lead, second or skip; hand is 1 for a broom held to the right of the body and -1 for the left. */
export function dressACurler(team, place, hand = 1) {
  const isSkip = place === 'skip';
  const clothes = wardrobeOf(team, isSkip);
  const curler = new Group();
  const wear = (shape) => {
    const part = new Mesh(shape, clothes.cloth);
    part.castShadow = true;
    part.receiveShadow = true;
    curler.add(part);
    return part;
  };
  const body = wear(clothes.bodies[isSkip ? 'lead' : place]);
  const arms = [1, -1].map((side) => ({ side, upper: wear(clothes.upperArm), fore: wear(clothes.foreArm) }));
  const legs = [1, -1].map((side) => ({ side, thigh: wear(clothes.thigh), shin: wear(clothes.shin) }));
  const shaft = wear(clothes.broom.shaft);
  const head = wear(clothes.broom.head);
  const onSide = (x, y, z) => new Vector3(x, y, z * hand);
  const ahead = new Vector3(1, 0, 0);
  const down = new Quaternion();

  return {
    figure: curler,
    /** Where the head of the broom rests, seen from the curler's own feet. */
    reach: { ahead: 2.95, side: 0.95 * hand, stroke: STROKE },
    /** scrub runs from -1 to 1 along the stroke, press from 0 (broom lifted) to 1 (weight on it), stride from -1 to 1. */
    sweep({ scrub = 0, press = 1, stride = 0 }) {
      const pad = onSide(2.95 + STROKE * scrub, 0.02 + 0.22 * (1 - press), 0.95 - 0.08 * scrub);
      const grip = onSide(0.72, 3.30, 0.30);
      const up = grip.clone().sub(pad).normalize();
      layLimb(shaft, pad, pad.clone().addScaledVector(up, 1), ahead);
      head.position.copy(pad);
      head.quaternion.copy(down.setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(up.z, -up.x)));
      const sway = 0.05 * scrub;
      body.position.set(sway, 0.03 * press * Math.abs(scrub) - 0.03, 0);

      for (const { side, upper, fore } of arms) {
        const low = side === hand;
        const shoulder = new Vector3(1.06 + sway, 3.42, side * 0.74);
        const glove = pad.clone().addScaledVector(up, low ? 2.15 : 3.25);
        const elbow = jointBetween(shoulder, glove, BONES.upperArm, BONES.foreArm, new Vector3(low ? 0.1 : -0.5, 0.15, side * 1.2));
        layLimb(upper, shoulder, elbow, ahead);
        layLimb(fore, elbow, glove, ahead);
      }
      for (const { side, thigh, shin } of legs) {
        const leading = side === hand ? 1 : -1;
        const hip = new Vector3(-0.30 + sway * 0.5, 2.28, side * 0.25);
        const foot = new Vector3(leading > 0 ? 0.55 + 0.35 * stride : -1.42 + 0.35 * stride, 0.13 + Math.max(0, leading * stride) * 0.10, side * (leading > 0 ? 0.52 : 0.40));
        const knee = jointBetween(hip, foot, BONES.thigh, BONES.shin, new Vector3(1, 0.1, side * 0.35));
        layLimb(thigh, hip, knee, ahead);
        layLimb(shin, knee, foot, ahead);
      }
    },
  };
}

/** Once the match is over the winners lean on their brooms behind the house and look at the lanes: lead, skip and second. */
export function gatherTheWinners({ scene }) {
  const teams = ['red', 'gold'].map((team) => ({
    team,
    figures: ['lead', 'skip', 'second'].map((place, i) => {
      const { figure, sweep } = dressACurler(team, place, i === 2 ? -1 : 1);
      sweep({ scrub: 0.4 * (i - 1), press: 1 });
      figure.position.set(i === 1 ? 7.2 : 6.9, 0, (i - 1) * 4.1);
      figure.rotation.y = Math.PI + (i - 1) * 0.35;
      scene.add(figure);
      return figure;
    }),
  }));
  return {
    update({ match }) {
      const { red, gold } = scoreOfEnds(match);
      const winner = match.stage === 'map' && (red > gold ? 'red' : 'gold');
      for (const { team, figures } of teams) for (const figure of figures) figure.visible = team === winner;
    },
  };
}
