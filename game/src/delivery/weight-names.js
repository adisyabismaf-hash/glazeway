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

/** The hardest notch that will not run past this spot: the brushes can carry a stone on, but nothing holds it back. */
export function notchFor(stops) {
  const all = Array.from({ length: NOTCHES }, (_, notch) => notch);
  return all.findLast((notch) => weightAt(notch).stops <= stops + 0.4) ?? 0;
}
