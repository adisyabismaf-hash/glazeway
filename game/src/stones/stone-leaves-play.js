// Out of play: wholly over the back line, against a side board, or stopped before it has cleared the hog line.
import { LINES, SHEET, STONE } from '../ice/sheet-measurements.js';
import { isMoving } from './stone-comes-to-rest.js';

/** The hog line spares a stone that has touched another one. */
export function stoneLeavesPlay(stone) {
  if (stone.x - STONE.radius > LINES.back) return 'THROUGH THE HOUSE';
  if (Math.abs(stone.y) + STONE.radius > SHEET.halfWidth) return 'OFF THE BOARDS';
  if (!isMoving(stone) && !stone.touched && stone.x - STONE.radius < LINES.hog) return 'SHORT OF THE HOG LINE';
  return null;
}
