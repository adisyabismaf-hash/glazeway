// What every half foot of the sheet does to a stone: 1 is plain ice, less is faster or straighter.
// STUB (section 3): every stone reads it, but no sweep writes to it yet.
import { SHEET } from '../ice/sheet-measurements.js';

const CELL = 0.5;
const ACROSS = SHEET.width / CELL;
const ALONG = SHEET.length / CELL;
const within = (cell, cells) => Math.max(0, Math.min(cells - 1, Math.floor(cell)));

export function createGlazeGrid() {
  return {
    friction: new Float32Array(ALONG * ACROSS).fill(1),
    curl: new Float32Array(ALONG * ACROSS).fill(1),
    cellAt: (x, y) => within((x - SHEET.farBackboard) / CELL, ALONG) * ACROSS + within((y + SHEET.halfWidth) / CELL, ACROSS),
  };
}
