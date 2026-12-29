// Keeps the ice in view: every label and pill reports the space it covers, and the report says when that is too much.
/** During play the HUD may cover this share of the screen; solid counts panels you cannot see through, centre the middle half. */
export const HUD_LIMITS = { all: 0.25, solid: 0.10, centre: 0.10 };
const EDGE = 4;

let stage = { width: 1280, height: 800 };
let claims = [];

export function startHudFrame(newStage) {
  stage = { width: newStage.width, height: newStage.height };
  claims = [];
}

/** box is { x, y, width, height } in stage units. A solid panel hides the ice behind it. */
export function claimHudSpace(name, box, solid = false) {
  claims.push({ name, box, solid });
}

const area = (box) => box.width * box.height;

function sharedArea(a, b) {
  const wide = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const high = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return wide > 0 && high > 0 ? wide * high : 0;
}

export function hudReport() {
  const whole = stage.width * stage.height;
  const centre = { x: stage.width * 0.25, y: stage.height * 0.25, width: stage.width * 0.5, height: stage.height * 0.5 };
  const overlaps = [];
  claims.forEach((a, i) => {
    for (const b of claims.slice(i + 1)) if (sharedArea(a.box, b.box) > 0) overlaps.push(`${a.name} / ${b.name}`);
  });
  const offTheEdge = claims
    .filter(({ box }) => box.x < EDGE || box.y < EDGE || box.x + box.width > stage.width - EDGE || box.y + box.height > stage.height - EDGE)
    .map(({ name }) => name);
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
