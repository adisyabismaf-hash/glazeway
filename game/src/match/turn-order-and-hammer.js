// Whose stone is next, and who has the last one: teams take turns, and the team without the hammer starts.
import { rivalOf } from './count-the-end.js';

export function whoThrowsNext({ hammer, stonesLeft: { red, gold } }) {
  if (red + gold === 0) return null;
  if (red !== gold) return red > gold ? 'red' : 'gold';
  return rivalOf(hammer);
}

/** The team that scores gives the hammer away; after a blank end it stays where it was. */
export const hammerAfter = (hammer, { team }) => (team ? rivalOf(team) : hammer);
