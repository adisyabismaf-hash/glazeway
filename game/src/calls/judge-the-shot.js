// Compares where a stone stopped with what was called, and says so.
import { nameThePlace } from '../ice/sheet-measurements.js';
import { yOn } from '../stones/predicted-path.js';

/** A guard or a draw is made within this many feet; a stone that is tapped has to move this far. */
const CLOSE = { GUARD: 3, DRAW: 1.8 };
const MOVED = 0.7;
const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** How far the end of a path is from the call, in feet: past the side of the stone to hit, or from the spot to stop on. */
export function missOf({ spot, stopsThere }, path) {
  const end = path.at(-1);
  if (!spot.hit) return stopsThere ? apart(end, spot) : Math.abs(yOn(path, spot.x) - spot.y);
  return Math.abs(yOn(path, spot.hit.x) - spot.y) + 3 * Math.max(0, spot.hit.x - end.x) + (stopsThere ? 0.1 * Math.abs(end.x - spot.x) : 0);
}

export function isMade({ spot, weight, stopsThere }, thrown, stones) {
  if (!spot.hit) return stopsThere ? stones.includes(thrown) && apart(thrown, spot) < CLOSE[weight] : !thrown.touched;
  const target = spot.wants ?? spot.hit;
  return !stones.includes(target) || (stopsThere && apart(target, spot.from) > MOVED);
}

/** A rule that was broken is told instead, if there is a notice of one already. */
export function judgeTheShot(match) {
  const { thrown, call, stones, notice } = match;
  if (!thrown || (notice && !call)) return;
  const lies = stones.includes(thrown) ? nameThePlace(thrown) : 'OUT OF PLAY';
  if (!call) match.notice = `YOUR STONE LIES: ${lies}`;
  else if (isMade(call, thrown, stones)) match.notice = `${call.name}: MADE`;
  else match.notice ??= `${call.name}: MISSED, ${lies}`;
}
