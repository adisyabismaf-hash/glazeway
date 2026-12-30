// All 48 calls a skip can make, twelve from each of the four families, and the reading of the ice they are made from.
import { distanceToButton, isInTheHouse, LINES, STONE } from '../ice/sheet-measurements.js';
import { rivalOf } from '../match/count-the-end.js';
import { DRAW_CALLS } from './draw-calls.js';
import { FREEZE_AND_TAP_CALLS } from './freeze-and-tap-calls.js';
import { GUARD_CALLS } from './guard-calls.js';
import { TAKEOUT_CALLS } from './takeout-calls.js';

export const SHOT_CALLS = Object.entries({ GUARD: GUARD_CALLS, DRAW: DRAW_CALLS, TOUCH: FREEZE_AND_TAP_CALLS, 'TAKE-OUT': TAKEOUT_CALLS })
  .flatMap(([family, calls]) => calls.map(([name, weight, spotOn]) => ({ name, family, weight, spotOn })));

/** Where a lane passes this far along the sheet, or where it ends if it is shorter. */
const along = ({ path }, x) => { const spot = path.find((one) => one.x >= x) ?? path.at(-1); return { x, y: spot.y }; };

/** The ice as this team's skip sees it. House stones come nearest the button first, guards nearest the house first. */
export function readTheIce({ stones, glaze }, team) {
  const lying = stones.filter(({ x }) => x < LINES.back + STONE.radius);
  const house = lying.filter(isInTheHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const guards = lying.filter((stone) => stone.x < LINES.tee && !isInTheHouse(stone)).sort((a, b) => b.x - a.x);
  const isOurs = (stone) => stone.team === team;
  const isTheirs = (stone) => stone.team === rivalOf(team);
  return {
    house, guards, along,
    ours: house.filter(isOurs), theirs: house.filter(isTheirs), ourGuards: guards.filter(isOurs), theirGuards: guards.filter(isTheirs),
    leads: house[0]?.team === team,
    /** The other team's newest lane that comes near the house. */
    lane: glaze.lanes.findLast((lane) => isTheirs(lane) && lane.path.at(-1)?.x > -14 && lane.path[0].x < -20),
    on: (stone, side = 0) => stone && { x: stone.x, y: stone.y + side * 2 * STONE.radius, hit: stone },
  };
}

/** The best call for you, and the best of two other families: a take-out and a draw are both on offer whenever both can be played. */
export function offerThreeCalls(calls) {
  const best = calls.filter((call, i) => calls.findIndex(({ family }) => family === call.family) === i);
  return best.slice(0, 3);
}
