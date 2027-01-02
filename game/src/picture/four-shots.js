// The four pictures in screenshots/, taken by the game itself: open it with ?shot=1, 2, 3 or 4. Each is a match set up by the game's own
// rules and thrown and swept by its own physics; what the words promise is played out on a copy of the ice first.
import { setTheEnd, stone, throwOne } from '../core/staged-moments.js';
import { releaseFromTheHack, stoneInHand } from '../delivery/release-from-the-hack.js';
import { weightAt, WEIGHTS } from '../delivery/weight-names.js';
import { claimHudSpace } from '../hud/hud-budget.js';
import { writeOutlined } from '../hud/outlined-text.js';
import { drawScoreboard } from '../hud/scoreboard-end-hammer-score.js';
import { STONE } from '../ice/sheet-measurements.js';
import { countTheEnd, scoreOfEnds } from '../match/count-the-end.js';
import { startNewMatch } from '../match/match-state.js';
import { hammerAfter } from '../match/turn-order-and-hammer.js';
import { predictBothWays, predictPath, yOn } from '../stones/predicted-path.js';
import { isSliding, stepTheIce } from '../stones/step-the-ice.js';
import { buildTheRink } from '../world/rink-built-from-the-ice-up.js';
import { buildCleanly, createPictureCamera, TWICE } from './clean-ice-from-above.js';
import { createTheMarks } from './paths-on-the-ice.js';
import { freezeTheIce } from './pebble-cracks-and-bubbles.js';

const RED = { team: 'red', notch: 4 };
const GOLD = { team: 'gold', notch: 4 };
/** Sheet F, where a stone curls the most. */
const RINK = 5;
const INK = { brushed: '#0062c4', plain: '#25364a', red: '#c8101c', gold: '#a86400' };
const PAINT = { brushed: '#00b2ff', plain: '#33475e', red: '#ff2a36', gold: '#ffb31a' };
/** The stone that is knocked out is caught here, in feet: a moment later it would leave play. */
const OUT_AT = { x: 6.1, y: 6.2 };
/** From here a path is in the picture, in feet. */
const IN_SIGHT = -34;

const LANES = [
  { ...RED, end: 2, broom: 5.9, turn: -1, from: -60, to: -6 },
  { ...GOLD, end: 4, broom: -6.3, turn: 1, from: -60, to: -4 },
];

/** An end with the results of the ends before it, and the hammer where they leave it. */
function endOf(end, stonesLeft, results, stones, changes) {
  const match = startNewMatch(RINK);
  setTheEnd(match, { end, stonesLeft, ...changes }, LANES.filter((lane) => lane.end < end), stones);
  let hammer = 'gold';
  match.endResults = [[1, 'red'], [2, 'gold'], [0, null], [2, 'red'], [1, 'gold'], [1, 'red'], ...results].slice(0, end - 1).map(([points, team]) => {
    const told = { team, points, hammer, stole: Boolean(team) && team !== hammer };
    hammer = hammerAfter(hammer, told);
    return told;
  });
  return Object.assign(match, { hammer });
}

/** The throw that passes, or for a draw stops at, this spot; swept: with the brushes on all the way. */
function aimedAt(match, { x, y, turn, stops, swept = false }) {
  const aim = { turn, broom: y - turn * 3, notch: 4, stops: stops ?? x };
  for (let i = 0; i < 6; i++) {
    const path = predictPath(match, stoneInHand({ ...match, aim }), swept);
    if (stops === undefined) aim.stops += (x - path.at(-1).x) * 0.9;
    aim.broom += y - yOn(path, stops === undefined ? x - 0.05 : x);
  }
  return aim;
}

const inSight = (path) => path.filter(({ x }) => x > IN_SIGHT);
const untilX = (path, x) => [...path.filter((spot) => spot.x < x), { x, y: yOn(path, x) }];
/** Where the stone has been since it came into the picture: its trail ends under it. */
const trailOf = (thrown) => [...inSight(thrown.lane.path).filter(({ x }) => x < thrown.x - 0.3), { x: thrown.x, y: thrown.y }];
const big = STONE.radius * TWICE;

/** 1: red's last stone of end 7, the end before picture 4. Left alone it would have run onto the guard; swept, it holds its line past it to the button. */
function cover(draw) {
  const match = endOf(7, { red: 0, gold: 1 }, [], [
    stone('red', 1.9, 3.3, 2.2), stone('gold', -2.3, 3.6, 1.1), stone('red', -3.4, -2.9, -0.7), stone('gold', 2.0, -3.0, 0.2), stone('gold', 4.9, 0.9, 1.6), stone('red', -9.4, -5.3, 0.9),
  ], { sweeping: true });
  const thrown = throwOne(match, { ...RED, stops: -7.1, broom: -3.6, turn: 1, from: -93, to: 99 }, -19.5);
  const { thrown: plain, sweep } = predictBothWays(match, thrown);
  const guard = stone('gold', -7.9, yOn(plain, -7.9) + 0.1, 0.5);
  match.stones.push(guard, thrown);
  Object.assign(match, { thrown, stage: 'slide' });
  draw.brushTrail(trailOf(thrown));
  draw.way(inSight(untilX(plain, guard.x - big)), PAINT.plain, { half: 0.19, dashed: true });
  draw.way([{ x: thrown.x, y: thrown.y }, ...sweep], PAINT.brushed, { half: 0.24, short: big });
  draw.place(sweep.at(-1), PAINT.brushed, big);
  return { match, words: [{ text: 'BRUSHED', x: -11.4, y: -2.55, colour: INK.brushed }, { text: 'UNBRUSHED', x: -10.9, y: 3.1, colour: INK.plain }], laneShows: 0.6, road: 'YOUR LANE = GOLD\'S HAMMER ROAD' };
}

/** 2: the red stone has hit the gold one, rolls to the button and stays; the gold one is out of the rings. */
function takeOut(draw) {
  const rival = stone('gold', -1, 3.8, 0.4);
  const match = endOf(6, { red: 3, gold: 2 }, [], [rival, stone('red', -2.9, -2.9, 2.2), stone('gold', 2.6, -3.4, 1.1), stone('red', -10.4, -3.4, -0.7)], { hammer: 'red' });
  match.aim = { ...aimedAt(match, { x: rival.x, y: rival.y - 0.3 * 2 * STONE.radius, turn: 1, stops: 45, swept: true }), threw: 'TAKE-OUT' };
  const from = { x: rival.x, y: rival.y };
  releaseFromTheHack(match);
  const { thrown } = match;
  const before = [];
  while (!thrown.touched && isSliding(match)) {
    match.sweeping = true;
    before.push({ x: thrown.x, y: thrown.y });
    stepTheIce(match, 1 / 120);
  }
  match.sweeping = false;
  const after = [{ x: thrown.x, y: thrown.y }];
  while (rival.x < OUT_AT.x && rival.y < OUT_AT.y && match.stones.includes(rival)) {
    stepTheIce(match, 1 / 120);
    after.push({ x: thrown.x, y: thrown.y });
  }
  match.stage = 'rest';
  draw.brushTrail([...inSight(thrown.lane.path).filter(({ x }) => x < before.at(-1).x), before.at(-1)]);
  draw.way(inSight(before), PAINT.red, { half: 0.2 });
  draw.place(from, PAINT.gold, big);
  draw.way([from, { x: rival.x - 0.7, y: rival.y - 0.3 }], PAINT.gold, { half: 0.24, arrow: true });
  return { match, words: [{ text: 'TAKE-OUT', x: -15.4, y: -0.2, size: 84, colour: INK.red }], road: 'GOLD\'S LANE = YOUR HAMMER ROAD' };
}

/** 3: a draw that has curled in behind the guard, with the brushes still on. */
function drawBehindTheGuard(draw) {
  const match = endOf(5, { red: 4, gold: 5 }, [], [stone('gold', -2.6, 4.0, 2.2), stone('red', 2.3, -3.5, 1.1), stone('gold', -4.2, -2.9, -0.7)], { sweeping: true });
  const throwing = { ...RED, stops: -3, broom: -2.4, turn: 1, from: -36, to: 99 };
  const end = throwOne({ ...match, glaze: structuredClone(match.glaze) }, throwing);
  const thrown = throwOne(match, throwing, end.x - 1.2);
  match.stones.push(stone('red', -12.6, end.y + 0.55, 0.5), thrown);
  Object.assign(match, { thrown, stage: 'slide', meant: throwing });
  draw.brushTrail(trailOf(thrown));
  return { match, words: [{ text: 'DRAW', x: -17.6, y: -3.9, size: 72, colour: INK.brushed }, { text: 'GUARD', x: -12.6, y: end.y + 2.3, colour: INK.red }], meter: -3, road: 'YOUR LANE = GOLD\'S HAMMER ROAD' };
}

/** Plays a throw out on a copy of the ice: its path, and what the end would then give. */
function playItOut(match, aim) {
  const trial = { ...match, stones: match.stones.map((one) => ({ ...one })), stonesLeft: { ...match.stonesLeft }, aim, sweeping: false, tocks: [] };
  releaseFromTheHack(trial);
  const { thrown } = trial;
  const path = [];
  while (isSliding(trial)) {
    if (!thrown.touched) path.push({ x: thrown.x, y: thrown.y });
    stepTheIce(trial, 1 / 120);
  }
  const { team, points } = countTheEnd(trial.stones);
  const score = scoreOfEnds(match);
  score[team] += points;
  const told = `${score.red}–${score.gold}`;
  return { path, rest: thrown, name: `FOR ${points}`, then: score.red > score.gold ? `WIN ${told}` : score.red === score.gold ? `${told} EXTRA END` : `LOSE ${told}` };
}

/** 4: one down with the last stone of the match, and two ways to play it. */
function lastStone(draw) {
  const shotStone = stone('gold', -1.4, 1.5, 0.4);
  const match = endOf(8, { red: 1, gold: 0 }, [[2, 'gold']], [shotStone, stone('red', 1.9, -2.3, 2.2), stone('gold', 3.6, 3.3, 1.1), stone('gold', -3.3, -3.7, -0.7), stone('gold', -10.4, 0.15, 0.9)], { hammer: 'red' });
  const hit = playItOut(match, aimedAt(match, { x: shotStone.x, y: shotStone.y, turn: -1, stops: 55 }));
  const button = playItOut(match, aimedAt(match, { x: 0, y: -0.1, turn: 1 }));
  match.stage = 'aim';
  draw.way(inSight(hit.path), PAINT.red, { half: 0.24, arrow: true });
  draw.way(inSight(button.path), PAINT.brushed, { half: 0.24, short: big });
  draw.place(button.rest, PAINT.brushed, big);
  return {
    match, road: 'GOLD\'S LANE = YOUR HAMMER ROAD',
    words: [
      { text: 'LAST STONE', x: -25.8, y: -0.25, size: 46, colour: INK.plain },
      { text: `DRAW ${button.name}`, x: -25.8, y: -5.7, size: 58, colour: INK.brushed }, { text: button.then, x: -25.8, y: -3.95, colour: INK.brushed },
      { text: `HIT ${hit.name}`, x: -25.8, y: 3.55, size: 58, colour: INK.red }, { text: hit.then, x: -25.8, y: 5.3, colour: INK.red },
    ],
  };
}

const drawTheWords = (words) => (view) => {
  for (const { text, x, y, size = 50, colour } of words) {
    const spot = view.spotOf({ x, y });
    writeOutlined(view, text, spot.x, spot.y, { size, colour, face: 'display', outline: '#ffffff', align: 'center', name: text.toLowerCase() });
  }
};

/** The four weights, with the one that was thrown lit and named. */
const drawTheWeight = (stops) => (view) => {
  const { ctx } = view;
  const [x, y, width, height] = [24, 552, 430, 98];
  const named = WEIGHTS.findLast((weight) => stops >= weight.stops - weight.touch) ?? WEIGHTS[0];
  ctx.fillStyle = 'rgba(7, 24, 44, 0.80)';
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 12);
  ctx.fill();
  writeOutlined(view, `${named.name} WEIGHT`, x + width / 2, y + 26, { size: 47, face: 'display', align: 'center', colour: '#ffe08a' });
  const parts = [96, 92, 144, 84];
  let at = x + 9;
  WEIGHTS.forEach((weight, i) => {
    const lit = weight === named;
    ctx.fillStyle = lit ? '#ffe08a' : 'rgba(214, 238, 250, 0.22)';
    ctx.fillRect(at, y + 50, parts[i] - 4, 40);
    writeOutlined(view, weight.name, at + parts[i] / 2 - 2, y + 70, { size: 38, face: 'display', align: 'center', colour: lit ? '#06182c' : '#ffffff', ...(lit && { outline: '#ffe08a' }) });
    at += parts[i];
  });
  claimHudSpace('weight', { x, y, width, height });
};

/** One line for the twist of the game, and one for what is in it. */
const drawTheFoot = (road) => (view) => {
  const { ctx, width, height } = view;
  ctx.fillStyle = 'rgba(7, 24, 44, 0.80)';
  const box = { x: width / 2 - 424, y: height - 92, width: 848, height: 84 };
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.width, box.height, 12);
  ctx.fill();
  claimHudSpace('foot', box);
  writeOutlined(view, road, width / 2, height - 70, { size: 42, face: 'display', align: 'center', colour: '#ffffff' });
  writeOutlined(view, '12 RINKS · 6 SHEETS · 8 ENDS · 16 STONES · 48 SHOT CALLS', width / 2, height - 29, { size: 43, face: 'display', align: 'center', colour: '#ffd98a' });
};

const SHOTS = { 1: cover, 2: takeOut, 3: drawBehindTheGuard, 4: lastStone };

/** { game, screen, frost, build, panels }: what to put in the running game, which screen to show, for how many seconds the frost has flown, the rink as the pictures show it, and the words. */
export function takeAShot(number) {
  if (!SHOTS[number]) throw new Error(`no shot ${number}; there are ${Object.keys(SHOTS).join(', ')}`);
  const iceTextures = freezeTheIce();
  const { marks, ...draw } = createTheMarks(iceTextures);
  const { match, words, meter, road, laneShows } = SHOTS[number](draw);
  for (const lane of match.glaze.lanes) if (lane !== match.thrown?.lane) draw.oldLane(lane, lane.team === 'red' ? laneShows : undefined);
  return {
    game: { match, view: 'judge', rinkIndex: match.rinkIndex, still: true },
    screen: 'match',
    frost: 0.25,
    build(painter, builders, cameras) {
      painter.film.glowStrength.value = 0;
      return buildTheRink(painter, [...buildCleanly(builders), ({ scene }) => { scene.add(marks); }], { ...cameras, judge: createPictureCamera() }, { size: TWICE, cap: 1.32 });
    },
    panels: [(view, game) => drawScoreboard(view, game, { top: 14, size: 1 }), drawTheWords(words), ...(meter === undefined ? [] : [drawTheWeight(meter)]), drawTheFoot(road)],
  };
}
