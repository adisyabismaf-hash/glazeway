// Moves every stone on the ice forward by one step of time.
import { sheetOf } from '../ice/six-sheets.js';
import { columnAt, glazeAt, sweepAhead } from '../sweep/glaze-grid-half-foot.js';
import { easeOf, SWEEPS } from '../sweep/glaze-speeds-and-straightens.js';
import { collideStones } from './stone-collision-impulse.js';
import { bringToRest, isMoving } from './stone-comes-to-rest.js';
import { curlByTurning } from './stone-curls-as-it-slows.js';
import { protectFreeGuards } from './free-guard-zone.js';
import { stoneLeavesPlay } from './stone-leaves-play.js';
import { slowBySliding } from './stone-slides-and-slows.js';

/** A real draw takes 26 seconds. The game plays it twice as fast; the path is the same. */
const PACE = 2;

/** The glaze under a stone eases the friction and the curl of the sheet. From the column sweptFrom on it is its own team's, and new. */
export function slideOn(match, stone, seconds, sweptFrom = Infinity) {
  const sheet = sheetOf(match);
  const ease = easeOf(columnAt(stone.x) >= sweptFrom ? { kind: SWEEPS[stone.team], strength: 1 } : glazeAt(match.glaze, stone));
  slowBySliding(stone, sheet.friction * ease.friction, seconds);
  curlByTurning(stone, sheet.curl * ease.curl, seconds);
  stone.x += stone.vx * seconds;
  stone.y += stone.vy * seconds;
  bringToRest(stone);
}

export const isSliding = (match) => match.stones.some(isMoving);

/** The stone the two sweepers may work on: the one just thrown, until it touches another. */
export const stoneToSweep = (match) => match.stones.find((stone) => stone.live && !stone.touched && isMoving(stone));

export function stepTheIce(match, seconds, onTock) {
  const moving = match.stones.filter(isMoving);
  if (!moving.length) return;
  const swept = match.sweeping && stoneToSweep(match);
  if (swept) sweepAhead(match, swept, seconds * PACE);
  for (const stone of moving) slideOn(match, stone, seconds * PACE);
  collideStones(match.stones, onTock);
  for (const stone of moving) {
    const why = stoneLeavesPlay(stone);
    if (why) match.stones.splice(match.stones.indexOf(stone), 1);
    if (why && stone.live) match.notice = why;
    if (!isMoving(stone)) stone.live = false;
  }
  if (!isSliding(match)) protectFreeGuards(match);
}
