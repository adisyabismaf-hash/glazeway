// Keeps the ice in view: every label and pill reports the space it covers, and the report says when that is too much.
/** During play the HUD may cover this share of the screen; solid counts panels you cannot see through, centre the middle half. */
export const HUD_LIMITS = { all: 0.25, solid: 0.10, centre: 0.10 };
const EDGE = 4;
/** Labels keep this far from each other. */
const APART = { across: 26, down: 3 };

let stage = { width: 1280, height: 800 };
let claims = [];
let keptClear = [];

export function startHudFrame(newStage) {
  stage = { width: newStage.width, height: newStage.height };
  claims = [];
  keptClear = [];
}

/** Words that look for a place of their own will not stand in the box round these spots: something is there that must be seen. */
export function keepClear(spots) {
  if (spots.includes(null)) return;
  const [left, top] = ['x', 'y'].map((way) => Math.min(...spots.map((spot) => spot[way])));
  keptClear.push({ x: left, y: top, width: Math.max(...spots.map(({ x }) => x)) - left, height: Math.max(...spots.map(({ y }) => y)) - top });
}

/** box is { x, y, width, height } in stage units. A solid panel hides the ice behind it. */
export function claimHudSpace(name, box, solid = false) {
  claims.push({ name, box, solid });
}

const area = (box) => box.width * box.height;
/** Boxes that only touch share nothing, however the numbers are rounded. */
const TOUCHING = 0.01;

function sharedArea(a, b) {
  const wide = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const high = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return wide > TOUCHING && high > TOUCHING ? wide * high : 0;
}

const isInThePicture = (box) => box.x >= EDGE && box.y >= EDGE && box.x + box.width <= stage.width - EDGE && box.y + box.height <= stage.height - EDGE;
const middleOf = ({ width, height }) => ({ x: width * 0.25, y: height * 0.25, width: width * 0.5, height: height * 0.5 });
const sum = (numbers) => numbers.reduce((all, one) => all + one, 0);

/** Can this spot be seen: is it in the picture, and not behind a panel or words that are already there? */
export function isInSight({ x, y }) {
  const isIn = (box) => x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height;
  return isIn({ x: 0, y: 0, ...stage }) && !claims.some(({ box }) => isIn(box));
}

/** Is there room for these boxes, inside the picture, a little apart from every other, and within the budget? */
export function hasRoom(boxes) {
  const taken = [...claims.map(({ box }) => ({ x: box.x - APART.across, y: box.y - APART.down, width: box.width + 2 * APART.across, height: box.height + 2 * APART.down })), ...keptClear];
  if (!boxes.every(isInThePicture)) return false;
  if (boxes.some((box) => taken.some((other) => sharedArea(box, other) > 0))) return false;
  const all = [...claims.map(({ box }) => box), ...boxes];
  const centre = middleOf(stage);
  return sum(all.map(area)) < HUD_LIMITS.all * area(stage) && sum(all.map((box) => sharedArea(box, centre))) < HUD_LIMITS.centre * area(centre);
}

export function hudReport() {
  const whole = area(stage);
  const centre = middleOf(stage);
  const overlaps = [];
  claims.forEach((a, i) => {
    for (const b of claims.slice(i + 1)) if (sharedArea(a.box, b.box) > 0) overlaps.push(`${a.name} / ${b.name}`);
  });
  const offTheEdge = claims.filter(({ box }) => !isInThePicture(box)).map(({ name }) => name);
  const shares = {
    all: claims.reduce((sum, { box }) => sum + area(box), 0) / whole,
    solid: claims.filter(({ solid }) => solid).reduce((sum, { box }) => sum + area(box), 0) / whole,
    centre: claims.reduce((sum, { box }) => sum + sharedArea(box, centre), 0) / area(centre),
  };
  return {
    panels: claims.map(({ name }) => name),
    boxes: Object.fromEntries(claims.map(({ name, box }) => [name, box])),
    overlaps,
    offTheEdge,
    ...shares,
    tooMuch: Object.keys(HUD_LIMITS).filter((part) => shares[part] > HUD_LIMITS[part]),
  };
}
