// Sets up moments of a match on purpose, drawn by the game's own code: for screenshots and for checks.
// Open the game with ?moment=house-of-sixteen to go straight to one. The shots of section 6 are added to this list.
import { LINES } from '../ice/sheet-measurements.js';

const stone = (team, x, y, angle, more = {}) => ({ team, x, y, angle, vx: 0, vy: 0, turn: 1, ...more });

/** End 7: ten stones in play, a red stone on its way with two sweepers, and the last ones waiting behind the back line. */
function houseOfSixteen(match) {
  match.end = 7;
  match.hammer = 'gold';
  match.endResults = [
    { team: 'red', points: 1 }, { team: 'gold', points: 2 }, { team: null, points: 0 },
    { team: 'red', points: 2 }, { team: 'gold', points: 1 }, { team: 'red', points: 1 },
  ];
  match.stonesLeft = { red: 2, gold: 3 };
  match.sweeping = true;
  match.stones = [
    stone('red', 0.55, -0.62, 0.4), stone('gold', -1.55, 1.05, 2.2), stone('red', -3.35, 2.75, 1.1), stone('gold', 2.55, 2.15, -0.7),
    stone('gold', -3.9, -2.15, 0.2), stone('red', 3.05, -3.25, 2.7), stone('gold', 4.55, 0.35, 1.6), stone('red', -8.1, -1.05, -0.4),
    stone('gold', -10.9, 1.75, 0.9), stone('red', 1.15, 4.85, -1.3),
    stone('red', 7.55, -6.7, 0), stone('red', 7.55, -5.55, 0), stone('gold', 7.55, 6.7, 0), stone('gold', 7.55, 5.55, 0), stone('gold', 7.55, 4.4, 0),
    stone('red', -17.4, 0.75, 0.6, { live: true, vx: 4.2, vy: -0.25 }),
  ];
}

/** The same end, with the live stone sliding from the hog line into the house over and over, for the camera to follow. */
function longGlide(match) {
  houseOfSixteen(match);
  match.preview = { seconds: 0, lasts: 14 };
}

const MOMENTS = { 'house-of-sixteen': houseOfSixteen, 'long-glide': longGlide };

export function stageAMoment(name, match) {
  if (!MOMENTS[name]) throw new Error(`no moment called ${name}; there are ${Object.keys(MOMENTS).join(', ')}`);
  MOMENTS[name](match);
  match.moment = name;
  return match;
}

/**
 * Moves the live stone along a set path, only so that the camera and the sweepers have something to follow.
 * STUB (section 2): goes away when stones slide by themselves.
 */
export function glideThePreview(match, seconds) {
  const live = match.stones.find((one) => one.live);
  if (!match.preview || !live) return;
  match.preview.seconds = (match.preview.seconds + seconds) % match.preview.lasts;
  const gone = Math.min(1, match.preview.seconds / (match.preview.lasts - 2.5));
  const slide = 1 - (1 - gone) ** 2;
  const x = LINES.hog - 14 + slide * 33.2;
  const y = 2.6 - 3.0 * slide ** 3;
  live.vx = (x - live.x) / seconds;
  live.vy = (y - live.y) / seconds;
  if (Math.abs(live.vx) > 40) Object.assign(live, { vx: 0, vy: 0 });
  live.angle += seconds * 0.55 * (1 - gone);
  Object.assign(live, { x, y });
}
