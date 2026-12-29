// The free guard zone: the first four stones of an end may not knock a rival guard out of play.
import { isInTheHouse, LINES } from '../ice/sheet-measurements.js';

const PROTECTED_UNTIL_STONE = 5;

const isFreeGuard = (stone) => stone.x > LINES.hog && stone.x < LINES.tee && !isInTheHouse(stone);

/** Before a throw: remembers how the ice lay. */
export function rememberTheGuards(match, team, stoneNumber) {
  match.before = stoneNumber < PROTECTED_UNTIL_STONE
    ? match.stones.map((stone) => ({ stone, lay: { ...stone }, free: stone.team !== team && isFreeGuard(stone) })) : [];
}

/** After it: if a free guard is gone, all goes back and the thrown stone comes off. */
export function protectFreeGuards(match) {
  if (!match.before.some(({ stone, free }) => free && !match.stones.includes(stone))) return;
  match.stones = match.before.map(({ stone, lay }) => Object.assign(stone, lay));
  match.notice = 'FREE GUARD: STONES PUT BACK';
}
