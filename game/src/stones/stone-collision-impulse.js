// Two stones meet: momentum passes along the line between their middles.
import { STONE } from '../ice/sheet-measurements.js';

const BOUNCE = 0.94;
const TOUCHING = 2 * STONE.radius;
/** One step can push through this many stones lying in a row. */
const PASSES = 5;

function meet(a, b, onTock) {
  const [x, y] = [b.x - a.x, b.y - a.y];
  const [vx, vy] = [b.vx - a.vx, b.vy - a.vy];
  const closing = x * vx + y * vy;
  const inside = x * x + y * y - TOUCHING ** 2;
  if (inside >= 0 || closing >= 0) return false;
  /** Back to the instant they touched, so the angle is exact, and forward again. */
  const square = vx * vx + vy * vy;
  const ago = (closing + Math.sqrt(closing * closing - square * inside)) / square;
  const nx = (x - vx * ago) / TOUCHING;
  const ny = (y - vy * ago) / TOUCHING;
  const hit = -(vx * nx + vy * ny);
  const push = (hit * (1 + BOUNCE)) / 2;
  for (const [stone, way] of [[a, -push], [b, push]]) {
    stone.touched ??= { ...stone };
    stone.vx += way * nx;
    stone.vy += way * ny;
    stone.x += way * nx * ago;
    stone.y += way * ny * ago;
  }
  onTock?.({ x: a.x + nx * STONE.radius, y: a.y + ny * STONE.radius, speed: hit });
  return true;
}

/** onTock({ x, y, speed }) hears every touch, for the sound and the frost. */
export function collideStones(stones, onTock) {
  let haveMet = true;
  for (let pass = 0; haveMet && pass < PASSES; pass++) {
    haveMet = false;
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) if (Math.abs(stones[j].x - stones[i].x) < TOUCHING && meet(stones[i], stones[j], onTock)) haveMet = true;
    }
  }
}
