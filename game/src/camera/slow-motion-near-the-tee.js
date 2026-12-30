// Slow motion for the moment that counts: near the tee, when a stone is about to touch another or to come to rest.
import { writeOutlined } from '../hud/outlined-text.js';
import { sheetOf } from '../ice/six-sheets.js';
import { TWELVE_RINKS } from '../world/twelve-rinks.js';
import { distanceToButton, STONE } from '../ice/sheet-measurements.js';

const NEAR_THE_TEE = 12;
const PACE = 0.4;
/** Seconds on the clock, once for each stone; the last of them bring the pace back up. */
const LONGEST = 1.2;
const BACK_UP = 0.3;
const ABOUT_TO_TOUCH = 1.5;
const ABOUT_TO_STOP = 1;

function isTheMoment(stone, stones) {
  if (Math.hypot(stone.vx, stone.vy) < ABOUT_TO_STOP) return true;
  return stones.some((other) => other !== stone && other.x > stone.x && Math.hypot(other.x - stone.x, other.y - stone.y) < 2 * STONE.radius + ABOUT_TO_TOUCH);
}

/** How much time passes on the ice while this much passes on the clock. */
export function slowNearTheTee(match, seconds) {
  const stone = match.stones.find(({ live }) => live);
  match.isSlow = false;
  if (!stone || distanceToButton(stone) > NEAR_THE_TEE || (stone.slowFor === undefined && !isTheMoment(stone, match.stones))) return seconds;
  stone.slowFor = (stone.slowFor ?? 0) + seconds;
  if (stone.slowFor > LONGEST) return seconds;
  match.isSlow = true;
  return seconds * (PACE + (1 - PACE) * Math.max(0, 1 - (LONGEST - stone.slowFor) / BACK_UP));
}

/** The rink and its sheet, and under them how it is filmed. */
export function drawTheCameraName(view, { match, view: camera }) {
  const rows = [`${TWELVE_RINKS[match.rinkIndex].name} · ${sheetOf(match).name}`, match.isSlow ? 'SLOW-MO' : camera === 'drone' && 'DRONE CAM'].filter(Boolean);
  rows.forEach((row, i) => writeOutlined(view, row, 24, 84 + i * 28, { size: 26, face: 'display', name: i ? 'camera name' : 'rink name' }));
}
