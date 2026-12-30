// Counts the stones that score when an end is over, and tells a steal, a blank and a hammer score apart.
import { distanceToButton, isInTheHouse } from '../ice/sheet-measurements.js';

export const rivalOf = (team) => (team === 'red' ? 'gold' : 'red');

/** Only one team scores: a point for each stone nearer the button than the best stone of the other. A blank end has team null. */
export function countTheEnd(stones) {
  const inHouse = stones.filter(isInTheHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const team = inHouse[0]?.team ?? null;
  const firstOfTheirs = inHouse.findIndex((stone) => stone.team !== team);
  const counting = firstOfTheirs < 0 ? inHouse : inHouse.slice(0, firstOfTheirs);
  return { team, points: counting.length, counting };
}

/** A steal is a score without the hammer. */
export function resultOf(match) {
  const { team, points } = countTheEnd(match.stones);
  return { team, points, stole: team !== null && team !== match.hammer };
}

export function scoreOfEnds({ endResults }) {
  const score = { red: 0, gold: 0 };
  for (const { team, points } of endResults) if (team) score[team] += points;
  return score;
}

export function tellTheEnd({ team, points, stole }) {
  return team ? `${team.toUpperCase()} ${stole ? 'STEALS' : 'SCORES'} ${points}` : 'BLANK END';
}
