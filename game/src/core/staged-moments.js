// Sets up moments of a match on purpose, drawn by the game's own code: for screenshots and for checks.
// Open the game with ?moment=house-of-sixteen to go straight to one, and add &still to hold it still. The four pictures in screenshots/ are set up in picture/four-shots.js.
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
/** A light draw on the lane of end 4: left to curl it stops short, swept it reaches the button. */
const RIDER = { ...SWEPT_BEFORE[1], stops: -7.3, from: -93, to: 99 };

/** Throws a stone by the rules of the game, on the ice of this match, and sweeps it between two spots. */
export function throwOne(match, { team, notch, stops, broom, turn, from, to }, until = Infinity) {
  const alone = { ...match, stones: [], stonesLeft: { red: 8, gold: 8 }, hammer: team === 'red' ? 'gold' : 'red', aim: { notch, stops, broom, turn } };
  releaseFromTheHack(alone);
  const [stone] = alone.stones;
  while (isSliding(alone) && stone.x < until) {
    alone.sweeping = stone.x >= from && stone.x < to;
    stepTheIce(alone, 1 / 120);
  }
  return stone;
}

function playTheEndsBefore(match, lanes = SWEPT_BEFORE) {
  for (let end = 1; end < match.end; end++) {
    for (const throwing of lanes.filter((one) => one.end === end)) throwOne({ ...match, end }, throwing);
    fadeTheGlaze(match);
  }
}

export const stone = (team, x, y, angle, more = {}) => ({ team, x, y, angle, vx: 0, vy: 0, turn: 1, ...more });

/** End 7: ten stones in play, a red stone swept down an old lane, and the last ones waiting behind the back line. */
function houseOfSixteen(match) {
  match.end = 7;
  match.hammer = 'gold';
  match.endResults = [
    { team: 'red', points: 1, stole: true }, { team: 'gold', points: 2 }, { team: null, points: 0 },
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
  match.thrown = match.stones.at(-1);
}

/** An end of its own on the same rink, with the lanes of the ends before it and these stones. */
export function setTheEnd(match, changes, lanes, stones) {
  houseOfSixteen(match);
  Object.assign(match, { glaze: createGlazeGrid(), thrown: null, sweeping: false, clock: 2, ...changes });
  match.endResults.length = match.end - 1;
  playTheEndsBefore(match, lanes);
  match.stones = stones;
}

/** You have swept the left side again and again, and the gold skip has seen it: its hammer takes that road. */
const goldsHammer = (match) => setTheEnd(match, { stonesLeft: { red: 0, gold: 1 } },
  [SWEPT_BEFORE[0], ...[[4, -4.9], [5, -4.6], [6, -4.9]].map(([end, broom]) => ({ ...SWEPT_BEFORE[1], end, broom }))],
  [
    stone('red', 1.3, 1.5, 0.4), stone('gold', -2.6, 1.2, 2.2), stone('red', 2.9, -2.6, 1.1), stone('gold', 3.6, 2.4, -0.7), stone('red', -4.3, 3.1, 0.2),
    stone('gold', 0.6, 4.7, 2.7), stone('red', -9.2, 0.9, 1.6), stone('red', -12.6, 2.9, -0.4), stone('gold', -14.2, -5.2, 0.9),
  ]);

/** End 6: red has the hammer and gold lies two all the same. */
const goldSteals = (match) => setTheEnd(match, { end: 6, hammer: 'red', stonesLeft: { red: 0, gold: 0 } }, SWEPT_BEFORE, [
  stone('gold', 0.35, -0.4, 0.4), stone('gold', -1.3, 1.1, 2.2), stone('red', -2.6, -2.2, 1.1), stone('red', 3.3, 2.0, -0.7),
  stone('gold', 1.2, -4.4, 0.2), stone('red', -5.2, 1.7, 2.7), stone('gold', -9.6, 0.6, 0.9), stone('red', -11.4, -3.4, -1.3),
]);

/** The same end 7 with your stone to throw, and three calls to choose from. */
function yourThreeCalls(match) {
  houseOfSixteen(match);
  match.stones.pop();
  Object.assign(match, { stonesLeft: { red: 3, gold: 3 }, thrown: null, sweeping: false, clock: 2 });
}

/** The same end, with the live stone let go at the far end, for the camera to follow. */
function longGlide(match) {
  houseOfSixteen(match);
  match.stones.pop();
  match.stones.push(match.thrown = throwOne(match, { team: 'red', broom: 1.4, turn: 1, notch: 3 }, -200));
}

/** The same stone a little earlier, before anyone has swept it. */
function ridingAnOldLane(match) {
  houseOfSixteen(match);
  match.stones.pop();
  match.glaze = createGlazeGrid();
  playTheEndsBefore(match);
  match.stones.push(match.thrown = throwOne(match, { ...RIDER, from: 99 }, -27));
}

const MOMENTS = { 'house-of-sixteen': houseOfSixteen, 'long-glide': longGlide, 'riding-an-old-lane': ridingAnOldLane, 'golds-hammer': goldsHammer, 'gold-steals': goldSteals, 'your-three-calls': yourThreeCalls };

export function stageAMoment(name, match) {
  if (!MOMENTS[name]) throw new Error(`no moment called ${name}; there are ${Object.keys(MOMENTS).join(', ')}`);
  MOMENTS[name](match);
  match.moment = name;
  return match;
}
