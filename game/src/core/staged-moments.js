// Sets up moments of a match on purpose, drawn by the game's own code: for screenshots and for checks.
// Open the game with ?moment=house-of-sixteen to go straight to one. The shots of section 6 are added to this list.
import { releaseFromTheHack } from '../delivery/release-from-the-hack.js';
import { isSliding, stepTheIce } from '../stones/step-the-ice.js';
import { fadeTheGlaze } from '../sweep/glaze-fades-each-end.js';
import { createGlazeGrid } from '../sweep/glaze-grid-half-foot.js';

/** What was swept in the ends before: a throw, and between which two spots the brushes were on. */
const SWEPT_BEFORE = [
  { end: 2, team: 'red', notch: 4, broom: 0.6, turn: 1, from: -52, to: -7 },
  { end: 4, team: 'red', notch: 4, broom: -3.6, turn: 1, from: -70, to: -1.5 },
  { end: 5, team: 'gold', notch: 4, broom: 5.4, turn: -1, from: -36, to: 1 },
];
/** A guard by its weight, on the lane of end 4: left to curl it stops short, swept it reaches the button. */
const RIDER = { ...SWEPT_BEFORE[1], notch: 2, from: -30, to: 99 };

/** Throws a stone by the rules of the game, on the ice of this match, and sweeps it between two spots. */
function throwOne(match, { team, notch, broom, turn, from, to }, until = Infinity) {
  const alone = { ...match, stones: [], stonesLeft: { red: 8, gold: 8 }, hammer: team === 'red' ? 'gold' : 'red', aim: { notch, broom, turn } };
  releaseFromTheHack(alone);
  const [stone] = alone.stones;
  while (isSliding(alone) && stone.x < until) {
    alone.sweeping = stone.x >= from && stone.x < to;
    stepTheIce(alone, 1 / 120);
  }
  return stone;
}

function playTheEndsBefore(match) {
  for (let end = 1; end < match.end; end++) {
    for (const throwing of SWEPT_BEFORE.filter((one) => one.end === end)) throwOne({ ...match, end }, throwing);
    fadeTheGlaze(match);
  }
}

const stone = (team, x, y, angle, more = {}) => ({ team, x, y, angle, vx: 0, vy: 0, turn: 1, ...more });

/** End 7: ten stones in play, a red stone swept down an old lane, and the last ones waiting behind the back line. */
function houseOfSixteen(match) {
  match.end = 7;
  match.hammer = 'gold';
  match.endResults = [
    { team: 'red', points: 1 }, { team: 'gold', points: 2 }, { team: null, points: 0 },
    { team: 'red', points: 2 }, { team: 'gold', points: 1 }, { team: 'red', points: 1 },
  ];
  match.stonesLeft = { red: 2, gold: 3 };
  match.sweeping = true;
  match.notice = null;
  playTheEndsBefore(match);
  match.stones = [
    stone('red', 0.55, -0.62, 0.4), stone('gold', -1.55, 1.05, 2.2), stone('red', -3.35, 2.75, 1.1), stone('gold', 2.55, 2.15, -0.7),
    stone('gold', -3.9, -2.15, 0.2), stone('red', 3.05, -3.25, 2.7), stone('gold', 4.55, 0.35, 1.6), stone('red', -8.1, -1.05, -0.4),
    stone('gold', -10.9, 1.75, 0.9), stone('red', 1.15, 4.85, -1.3),
    stone('red', 7.55, -6.7, 0), stone('red', 7.55, -5.55, 0), stone('gold', 7.55, 6.7, 0), stone('gold', 7.55, 5.55, 0), stone('gold', 7.55, 4.4, 0),
    throwOne(match, RIDER, -15.5),
  ];
}

/** The same end, with the live stone let go at the far end, for the camera to follow. */
function longGlide(match) {
  houseOfSixteen(match);
  match.stones.pop();
  match.stones.push(throwOne(match, { team: 'red', broom: -2.6, turn: 1, notch: 4 }, -200));
}

/** The same stone a little earlier, before anyone has swept it. */
function ridingAnOldLane(match) {
  houseOfSixteen(match);
  match.stones.pop();
  match.glaze = createGlazeGrid();
  playTheEndsBefore(match);
  match.stones.push(throwOne(match, { ...RIDER, from: 99 }, -27));
}

const MOMENTS = { 'house-of-sixteen': houseOfSixteen, 'long-glide': longGlide, 'riding-an-old-lane': ridingAnOldLane };

export function stageAMoment(name, match) {
  if (!MOMENTS[name]) throw new Error(`no moment called ${name}; there are ${Object.keys(MOMENTS).join(', ')}`);
  MOMENTS[name](match);
  match.moment = name;
  return match;
}
