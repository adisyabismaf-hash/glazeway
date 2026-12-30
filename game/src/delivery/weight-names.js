// The weights by name, each told by where its stone would stop untouched, in feet past the tee.
export const WEIGHTS = [
  { name: 'GUARD', stops: -12.5, touch: 2.5 },
  { name: 'DRAW', stops: 0, touch: 3 },
  { name: 'TAKE-OUT', stops: 55, touch: 14 },
  { name: 'PEEL', stops: 105, touch: 16 },
];
const TOUCHES = ['LIGHT ', '', 'FIRM '];
export const NOTCHES = WEIGHTS.length * TOUCHES.length;
export const MID_NOTCH = 4;

export function weightAt(notch) {
  const { name, stops, touch } = WEIGHTS[Math.floor(notch / 3)];
  return { name, label: TOUCHES[notch % 3] + name, stops: stops + touch * ((notch % 3) - 1) };
}

/** The power bar's marker, 0 to NOTCHES: from the lightest weight to the hardest and back, SWING seconds each way. */
const SWING = 1.1;
export const markAt = ({ clock }) => (NOTCHES - 0.001) * (1 - Math.abs(1 - ((clock / SWING) % 2)));

/** The weight at a mark: that of a notch at its middle, and between two middles something between the two. */
export function stopsAt(mark) {
  const at = Math.max(0, Math.min(NOTCHES - 1.001, mark - 0.5));
  const [a, b] = [0, 1].map((more) => weightAt(Math.floor(at) + more).stops);
  return a + (b - a) * (at % 1);
}

/** The hardest notch that will not run past this spot: the brushes can carry a stone on, but nothing holds it back. */
export function notchFor(stops) {
  const all = Array.from({ length: NOTCHES }, (_, notch) => notch);
  return all.findLast((notch) => weightAt(notch).stops <= stops + 0.4) ?? 0;
}
