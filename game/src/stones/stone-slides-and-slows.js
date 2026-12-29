// Friction: ice drags harder on a slow stone than on a fast one.
/** Feet per second lost each second; friction is 1 on plain ice. */
const slowingAt = (speed, friction) => friction * (0.2 + 0.16 / (1 + 0.6 * speed));

export function slowBySliding(stone, friction, seconds) {
  const speed = Math.hypot(stone.vx, stone.vy);
  const kept = Math.max(0, 1 - (slowingAt(speed, friction) * seconds) / speed);
  stone.vx *= kept;
  stone.vy *= kept;
}

/** The speed that carries a stone this many feet, worked out backwards from rest. */
export function speedToRun(feet, friction = 1) {
  let speed = 0;
  for (let run = 0; run < feet; run += speed / 60) speed += slowingAt(speed, friction) / 60;
  return speed;
}
