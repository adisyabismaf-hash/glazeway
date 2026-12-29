// Whose stone is next, and who has the last one: teams take turns, and the team without the hammer starts.
export function whoThrowsNext({ hammer, stonesLeft: { red, gold } }) {
  if (red + gold === 0) return null;
  if (red !== gold) return red > gold ? 'red' : 'gold';
  return hammer === 'gold' ? 'red' : 'gold';
}
