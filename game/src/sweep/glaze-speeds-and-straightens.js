// On glaze a stone runs faster and curls less, whoever threw it and whoever swept the lane.
/** What a kind of glaze at full strength does to friction and to curl, and the share of it that every end takes away. Swept all the way, a draw runs 8 to 10 feet farther. */
export const GLAZE = [
  { name: 'PLAIN', friction: 1, curl: 1, fades: 0 },
  { name: 'CLEAR', friction: 0.92, curl: 0.70, fades: 0.15 },
  { name: 'BLACK', friction: 0.90, curl: 0.30, fades: 0.05 },
];
/** The kind each team's brushes leave behind. */
export const SWEEPS = { red: 1, gold: 2 };

/** Half as much glaze does half as much. */
export function easeOf({ kind, strength }) {
  const { friction, curl } = GLAZE[kind];
  return { friction: 1 - (1 - friction) * strength, curl: 1 - (1 - curl) * strength };
}
