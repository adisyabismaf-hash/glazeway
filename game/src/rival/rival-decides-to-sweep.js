// Gold's sweepers: they brush for as long as the swept path ends nearer the call than the other one.
import { missOf } from '../calls/judge-the-shot.js';
import { predictBothWays } from '../stones/predicted-path.js';
import { stoneToSweep } from '../stones/step-the-ice.js';

/** They look again after this many seconds, and do not move for less than this many feet. */
const LOOK_AGAIN = 0.12;
const NOT_WORTH_IT = 0.15;

export function goldSweeps(match) {
  const stone = stoneToSweep(match);
  if (!stone || !match.call) return false;
  if (match.clock < (stone.looksAgain ?? 0)) return match.sweeping;
  stone.looksAgain = match.clock + LOOK_AGAIN;
  const { sweep, curl } = predictBothWays(match, stone);
  return missOf(match.call, sweep) < missOf(match.call, curl) - NOT_WORTH_IT;
}
