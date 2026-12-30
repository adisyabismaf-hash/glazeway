// Throws the gold stone where the skip holds the broom, as well as a good curler can: a little off in weight and in line.
import { randomFrom } from '../core/random-from-a-seed.js';
import { releaseFromTheHack } from '../delivery/release-from-the-hack.js';

/** The most it can be off, in feet: how far it runs, and across the tee line. */
const OFF = { weight: 2.6, line: 0.55 };
/** A stone that has to stop somewhere is thrown this much short, and the brushes bring it. */
const FOR_THE_BRUSHES = { GUARD: 2, DRAW: 3.5 };

export function deliverForGold(match) {
  const { call: { aim, weight }, rinkIndex, end, stonesLeft } = match;
  const random = randomFrom(rinkIndex * 977 + end * 61 + stonesLeft.gold + 5);
  const off = () => random() - random();
  match.aim = { ...aim, stops: aim.stops - (FOR_THE_BRUSHES[weight] ?? 0) + OFF.weight * off(), broom: aim.broom + OFF.line * off() };
  releaseFromTheHack(match);
}
