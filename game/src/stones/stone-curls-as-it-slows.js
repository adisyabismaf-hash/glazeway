// Curl: a turning stone bends towards the side its front edge turns to, and more so as it slows.
const PULL = 0.06;
const SPIN = 0.9;

/** turn is 1 for an in-turn (clockwise, bends to the thrower's right, where y grows), -1 for an out-turn. */
export function curlByTurning(stone, curl, seconds) {
  const speed = Math.hypot(stone.vx, stone.vy);
  const bend = (stone.turn * curl * PULL * seconds) / (1 + 0.45 * speed) / Math.max(speed, 0.4);
  const [c, s] = [Math.cos(bend), Math.sin(bend)];
  [stone.vx, stone.vy] = [stone.vx * c - stone.vy * s, stone.vx * s + stone.vy * c];
  stone.angle += stone.turn * SPIN * Math.min(1, speed / 1.5) * seconds;
}
