// Decides when a slow stone has stopped, and where.
const CREEP = 0.03;

export const isMoving = (stone) => stone.vx !== 0 || stone.vy !== 0;

export function bringToRest(stone) {
  if (Math.hypot(stone.vx, stone.vy) < CREEP) Object.assign(stone, { vx: 0, vy: 0 });
}
