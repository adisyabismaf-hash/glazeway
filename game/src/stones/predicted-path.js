// Where a stone goes with nothing in its way: the ice's own steps, on a copy of the stone.
import { LINES, STONE } from '../ice/sheet-measurements.js';
import { BRUSHES_AHEAD, columnAt } from '../sweep/glaze-grid-half-foot.js';
import { isMoving } from './stone-comes-to-rest.js';
import { slideOn } from './step-the-ice.js';

const STEP = 1 / 60;

/** Points about a foot apart; the last one is where the stone stops or leaves play. swept: with the brushes on from here to the end. */
export function predictPath(match, stone, swept = false) {
  const ghost = { ...stone };
  const sweptFrom = swept ? columnAt(stone.x + BRUSHES_AHEAD[0]) : Infinity;
  const path = [];
  for (let run = 1; isMoving(ghost) && ghost.x - STONE.radius <= LINES.back; run += Math.hypot(ghost.vx, ghost.vy) * STEP) {
    if (run >= 1) { path.push({ x: ghost.x, y: ghost.y }); run -= 1; }
    slideOn(match, ghost, STEP, sweptFrom);
  }
  return [...path, { x: ghost.x, y: ghost.y }];
}

/** The two ways on from here, left to curl or swept from now on, and how far the swept one ends up from the stone as it was thrown, in feet. */
export function predictBothWays(match, stone) {
  const [curl, sweep] = [predictPath(match, stone), predictPath(match, stone, true)];
  const thrown = stone.asThrown ?? curl;
  const rest = thrown.at(-1);
  const passing = [...stone.lane?.path ?? [], ...sweep].find(({ x }) => x >= rest.x) ?? sweep.at(-1);
  return { stone, thrown, curl, sweep, farther: sweep.at(-1).x - rest.x, straighter: Math.abs(rest.y - passing.y) };
}

/** Where a path crosses this line across the sheet, or where it ends before it. */
export function yOn(path, x) {
  const next = path.findIndex((spot) => spot.x >= x);
  if (next < 1) return path.at(next).y;
  const [a, b] = [path[next - 1], path[next]];
  return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
}
