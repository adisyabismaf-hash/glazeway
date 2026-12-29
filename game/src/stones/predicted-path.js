// Where a stone goes with nothing in its way: the ice's own steps, on a copy of the stone.
import { isMoving } from './stone-comes-to-rest.js';
import { slideOn } from './step-the-ice.js';

const STEP = 1 / 60;

/** Points about a foot apart; the last one is where the stone stops. */
export function predictPath(match, stone) {
  const ghost = { ...stone };
  const path = [];
  for (let run = 1; isMoving(ghost) && ghost.x < 12; run += Math.hypot(ghost.vx, ghost.vy) * STEP) {
    if (run >= 1) { path.push({ x: ghost.x, y: ghost.y }); run -= 1; }
    slideOn(match, ghost, STEP);
  }
  return [...path, { x: ghost.x, y: ghost.y }];
}
