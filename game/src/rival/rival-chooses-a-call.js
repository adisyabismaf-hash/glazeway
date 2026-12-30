// Tries the calls on the ice as it is and picks the best. Your own skip thinks the same way, for the three calls you are offered.
import { readTheIce, SHOT_CALLS } from '../calls/forty-eight-shot-calls.js';
import { isMade } from '../calls/judge-the-shot.js';
import { randomFrom } from '../core/random-from-a-seed.js';
import { releaseFromTheHack, stoneInHand } from '../delivery/release-from-the-hack.js';
import { notchFor, WEIGHTS } from '../delivery/weight-names.js';
import { distanceToButton, isInTheHouse, LINES, RINGS } from '../ice/sheet-measurements.js';
import { countTheEnd, rivalOf, scoreOfEnds } from '../match/count-the-end.js';
import { predictPath, yOn } from '../stones/predicted-path.js';
import { isSliding, stepTheIce } from '../stones/step-the-ice.js';
import { readTheSweeper, sideOf } from './rival-reads-your-sweeping.js';
import { laneRidden, worthOfARoad } from './rival-rides-your-lane.js';

const WIDEST = 6.8;
const TRIES = 4;
/** And no more of them once the stone comes this near, in feet. */
const NEAR_ENOUGH = 0.08;
/** Steps on the ice between two pauses for breath. */
export const BREATH = 200;
/** Two calls worth nearly the same are a matter of taste, in points. */
const TASTE = 0.3;
/** Gold says that it reads you only when it follows your habit for more feet than this. */
const LONG_RIDE = 24;
/** A call that would not do what its name says costs this many points, however well the stones happen to lie after it. */
const A_FLUKE = 1;

/** Works back from the spot to the throw: a few tries, each put right by how far the last one was off. */
function* aimAt(match, { spot, weight, stopsThere }, turn) {
  const aim = { turn, broom: spot.y - turn * 3, notch: 0, stops: stopsThere ? spot.x : WEIGHTS.find(({ name }) => name === weight).stops };
  let path;
  for (let i = 0; i < TRIES; i++) {
    yield;
    path = predictPath(match, stoneInHand({ ...match, aim }));
    const short = stopsThere ? spot.x - path.at(-1).x : 0;
    const wide = spot.y - yOn(path, spot.hit?.x ?? spot.x);
    if (i === TRIES - 1 || Math.abs(short) + Math.abs(wide) < NEAR_ENOUGH) break;
    aim.stops += short * 0.9;
    aim.broom += wide;
  }
  aim.notch = notchFor(aim.stops);
  return Math.abs(aim.broom) <= WIDEST ? { aim, path } : null;
}

/** Plays the throw out on a copy of the ice, and sees whether the call is made. */
function* playItOut(match, aim, call) {
  const copies = new Map(match.stones.map((stone) => [stone, { ...stone }]));
  const { spot } = call;
  const trial = { ...match, stones: [...copies.values()], stonesLeft: { ...match.stonesLeft }, aim, sweeping: false };
  releaseFromTheHack(trial);
  for (let step = 1; isSliding(trial); step++) {
    stepTheIce(trial, 1 / 60);
    if (step % BREATH === 0) yield;
  }
  trial.isMade = isMade({ ...call, spot: { ...spot, hit: copies.get(spot.hit), wants: copies.get(spot.wants) } }, trial.thrown, trial.stones);
  return trial;
}

/** With the last stone only the score counts, and one point is a poor use of the hammer: a blank end keeps it. */
function worthOfTheEnd(match, team, points) {
  const score = scoreOfEnds(match);
  const lead = score[team] - score[rivalOf(team)] + points;
  if (match.end >= match.ends) return 0.1 * points + (lead ? 8 * Math.sign(lead) : 0);
  if (match.hammer !== team) return points;
  return { 0: 0.8, 1: 0.6 }[points] ?? points;
}

/** Before that: who lies shot, how close the stones are, which are covered, and guards where this team wants them. An open stone early in an end is soon hit. */
function worthOfTheLie(match, team) {
  const { stones, stonesLeft, hammer } = match;
  const counted = countTheEnd(stones);
  const points = counted.points * (counted.team === team ? 1 : -1);
  if (!stonesLeft.red && !stonesLeft.gold) return worthOfTheEnd(match, team, points);
  const early = Math.min(1, (stonesLeft.red + stonesLeft.gold) / 12);
  return stones.reduce((worth, stone) => {
    const mine = stone.team === team ? 1 : -1;
    if (isInTheHouse(stone)) {
      const isCovered = stones.some((guard) => guard.x < stone.x - 2 && guard.x > LINES.hog && Math.abs(guard.y - stone.y) < 0.8);
      return worth + mine * (1 - distanceToButton(stone) / (RINGS.twelveFoot + 1)) * (isCovered ? 1.1 : 0.7 - 0.45 * early);
    }
    const isInTheMiddle = Math.abs(stone.y) < 2;
    return worth + (isInTheMiddle === (hammer !== team) ? 0.6 : -0.3) * early * (stone.x < 0 && stone.x > LINES.hog ? 1 : 0);
  }, points * (0.8 - 0.6 * early));
}

/** Every call that this ice allows, with either turn: { name, family, weight, spot, aim, road, reads, worth }, the best first. It pauses for breath as it goes. */
export function* planTheCalls(match, team) {
  const ice = readTheIce(match, team);
  const habit = team === 'gold' ? readTheSweeper(match) : null;
  const isLast = match.stonesLeft.red + match.stonesLeft.gold === 1;
  const taste = randomFrom(match.rinkIndex * 1000 + match.end * 40 + match.stonesLeft.red * 9 + match.stonesLeft.gold + 1);
  const weighed = [];
  for (const { spotOn, ...shot } of SHOT_CALLS) {
    const spot = spotOn(ice);
    if (!spot) continue;
    const target = spot.wants ?? spot.hit;
    const call = { ...shot, spot: { ...spot, from: target && { x: target.x, y: target.y } }, stopsThere: shot.weight === 'GUARD' || shot.weight === 'DRAW' };
    for (const turn of [1, -1]) {
      const thrown = yield* aimAt(match, call, turn);
      if (!thrown) continue;
      const road = laneRidden(match, thrown.path, team);
      const playsTo = road?.lane ?? (shot.name === 'BLOCK THE LANE' ? ice.lane : null);
      const reads = Boolean(habit && playsTo) && sideOf(playsTo) === habit.side && (!road || road.feet > LONG_RIDE);
      const lie = yield* playItOut(match, thrown.aim, call);
      const worth = worthOfTheLie(lie, team) - (lie.isMade ? 0 : A_FLUKE) + worthOfARoad(road, isLast) + (reads ? 0.25 : 0) + TASTE * taste();
      weighed.push({ ...call, aim: thrown.aim, road, reads: reads ? habit : null, worth });
    }
  }
  return weighed.sort((a, b) => b.worth - a.worth);
}

/** Thinks for this many milliseconds, so that no frame waits for a skip. Returns the calls once they are all weighed. */
export function thinkOn(match, most = 1.2) {
  const until = performance.now() + most;
  do {
    const { done, value } = match.thinking.next();
    if (!done) continue;
    match.thinking = null;
    return value;
  } while (performance.now() < until);
  return null;
}
