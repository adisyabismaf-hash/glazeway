// Where every line and ring of a curling sheet lies, in feet.
// x runs along the sheet and is 0 on the tee line stones are thrown at; y runs across it and is 0 on the centre line.
// The 3D scene uses the same numbers: x stays x, y becomes z, and height above the ice is y.
export const SHEET = {
  length: 146,
  width: 15,
  backboard: 16,
  farBackboard: -130,
  halfWidth: 7.5,
};

/** The end stones are thrown at. The other end is its mirror image, 114 feet away. */
export const LINES = { hog: -21, tee: 0, back: 6, hack: 12 };
export const TEE_TO_TEE = 114;

export const RINGS = { twelveFoot: 6, eightFoot: 4, fourFoot: 2, button: 0.5 };

/** 36 inches round and 4.5 inches high, the most and the least the rules allow. */
export const STONE = { radius: 0.478, height: 0.375, handleTop: 0.6 };

export const distanceToButton = ({ x, y }) => Math.hypot(x, y);

/** What a curler calls the place where a stone lies. */
export function nameThePlace({ x, y }) {
  if (x - STONE.radius > LINES.back || Math.abs(y) + STONE.radius > SHEET.halfWidth) return 'OUT OF PLAY';
  if (x - STONE.radius < LINES.hog) return 'SHORT OF THE HOG LINE';
  const near = distanceToButton({ x, y }) - STONE.radius;
  if (near < RINGS.button) return 'BUTTON';
  const ring = [['4-FOOT', RINGS.fourFoot], ['8-FOOT', RINGS.eightFoot], ['12-FOOT', RINGS.twelveFoot]].find(([, radius]) => near < radius);
  return ring?.[0] ?? (x < LINES.tee ? 'GUARD' : 'BESIDE THE HOUSE');
}

export const isInTheHouse = (stone) => distanceToButton(stone) - STONE.radius < RINGS.twelveFoot;
