// What every half foot of the sheet holds: the kind of glaze, how much of it is left, and the lane it is part of.
// The ice is drawn from these same numbers, so a stone rides on what you see. The newest sweep wins the cell.
import { SHEET } from '../ice/sheet-measurements.js';
import { SWEEPS } from './glaze-speeds-and-straightens.js';

const CELL = 0.5;
export const ALONG = SHEET.length / CELL;
export const ACROSS = SHEET.width / CELL;
/** Two sweepers polish this many feet to each side of the stone's path. */
export const LANE_HALF_WIDTH = 1;
/** How many feet ahead of the stone each of the two brushes works. */
export const BRUSHES_AHEAD = [1.05, 2.2];
/** Strokes of a brush in a second on the ice, where time runs twice as fast as on the clock. */
const STROKES = 1.7;
/** Cells up to this many feet beside a lane learn how far off its edge is, so that it can be drawn sharp between two cells. */
const BESIDE = 1;

const within = (cell, cells) => Math.max(0, Math.min(cells - 1, Math.floor(cell)));
export const columnAt = (x) => within((x - SHEET.farBackboard) / CELL, ALONG);
const rowAt = (y) => within((y + SHEET.halfWidth) / CELL, ACROSS);

/** A sheet with fresh pebble on it: every match starts on one. */
export function createGlazeGrid() {
  return {
    /** Four numbers a cell: kind (0 or less is plain ice, less beside a lane), strength 1 to 0, loose frost 1 to 0, and lane, counted from 1. */
    cells: new Float32Array(ALONG * ACROSS * 4),
    /** Four more: feet to the edge of the clear glaze and of the black (below 0 is inside), the middle of the lane, strokes swept. */
    edges: new Float32Array(ALONG * ACROSS * 4).fill(BESIDE),
    /** One for each stone that was swept: { id, end, team, kind, strokes, path }. */
    lanes: [],
  };
}

/** What lies under a spot: { kind, strength, lane }. */
export function glazeAt({ cells, lanes }, { x, y }) {
  const at = (rowAt(y) * ALONG + columnAt(x)) * 4;
  return cells[at] > 0 ? { kind: cells[at], strength: cells[at + 1], lane: lanes[cells[at + 3] - 1] } : { kind: 0, strength: 0, lane: null };
}

/** Lays one column of a lane: new glaze inside its edges, whatever was there before. */
function polishAcross({ cells, edges }, column, middle, strokes, { id, kind, half = LANE_HALF_WIDTH }) {
  const far = half + BESIDE;
  for (let row = rowAt(middle - far); row <= rowAt(middle + far); row++) {
    const at = (row * ALONG + column) * 4;
    const outside = Math.abs((row + 0.5) * CELL - SHEET.halfWidth - middle) - half;
    const [mine, other] = [at + kind - 1, at + 2 - kind];
    const closerToAnother = outside > Math.min(edges[mine], edges[other]) && cells[at + 3] !== id;
    edges[mine] = Math.min(edges[mine], outside);
    edges[other] = Math.max(edges[other], -outside);
    if (outside > 0 && (cells[at] > 0 || closerToAnother)) continue;
    edges.set([middle, strokes], at + 2);
    cells.set([outside > 0 ? -kind : kind, 1, 1, id], at);
  }
}

/** The same lanes on a fresh sheet, this many feet wide to each side and the last one on top, each whole from its first stroke to its last. */
export function layAgain(lanes, half) {
  const glaze = createGlazeGrid();
  glaze.lanes = lanes.map((lane, i) => ({ ...lane, id: i + 1, half }));
  for (const lane of glaze.lanes) {
    const whole = [];
    for (const next of lane.path) {
      for (let last = whole.at(-1); last && last.column < next.column - 1; last = whole.at(-1)) {
        whole.push({ column: last.column + 1, x: last.x + CELL, y: last.y + (next.y - last.y) / (next.column - last.column) });
      }
      whole.push(next);
    }
    whole.forEach(({ column, y }, i) => polishAcross(glaze, column, y, i * 0.25, lane));
    lane.path = whole;
  }
  return glaze;
}

/** The brushes run ahead of the stone and glaze the ice it is about to reach. */
export function sweepAhead(match, stone, seconds) {
  const { glaze, end } = match;
  if (!stone.lane) glaze.lanes.push(stone.lane = { id: glaze.lanes.length + 1, end, team: stone.team, kind: SWEEPS[stone.team], strokes: 0, path: [] });
  const { lane } = stone;
  lane.strokes += STROKES * seconds;
  const [near, far] = BRUSHES_AHEAD;
  for (let column = columnAt(stone.x + near); column <= columnAt(stone.x + far); column++) {
    const ahead = (column + 0.5) * CELL + SHEET.farBackboard - stone.x;
    const middle = stone.y + (ahead * stone.vy) / stone.vx;
    polishAcross(glaze, column, middle, lane.strokes + (STROKES * (ahead - near)) / stone.vx, lane);
    if (!(lane.path.at(-1)?.column >= column)) lane.path.push({ column, x: stone.x + ahead, y: middle });
  }
}
