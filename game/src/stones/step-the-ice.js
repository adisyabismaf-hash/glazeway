// Moves every stone on the ice forward by one step of time.
import { sheetOf } from '../ice/six-sheets.js';
import { collideStones } from './stone-collision-impulse.js';
import { bringToRest, isMoving } from './stone-comes-to-rest.js';
import { curlByTurning } from './stone-curls-as-it-slows.js';
import { protectFreeGuards } from './free-guard-zone.js';
import { stoneLeavesPlay } from './stone-leaves-play.js';
import { slowBySliding } from './stone-slides-and-slows.js';

/** A real draw takes 26 seconds. The game plays it twice as fast; the path is the same. */
const PACE = 2;

/** The glaze cell under a stone scales the friction and the curl of the sheet. */
export function slideOn(match, stone, seconds) {
  const sheet = sheetOf(match);
  const cell = match.glaze.cellAt(stone.x, stone.y);
  slowBySliding(stone, sheet.friction * match.glaze.friction[cell], seconds);
  curlByTurning(stone, sheet.curl * match.glaze.curl[cell], seconds);
  stone.x += stone.vx * seconds;
  stone.y += stone.vy * seconds;
  bringToRest(stone);
}

export const isSliding = (match) => match.stones.some(isMoving);

export function stepTheIce(match, seconds, onTock) {
  const moving = match.stones.filter(isMoving);
  if (!moving.length) return;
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
