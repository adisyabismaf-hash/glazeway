// Lets go of the handle just before the near hog line, on the line from the hack to the broom.
import { LINES, SHEET, STONE, TEE_TO_TEE } from '../ice/sheet-measurements.js';
import { sheetOf } from '../ice/six-sheets.js';
import { STONES_EACH } from '../match/match-state.js';
import { whoThrowsNext } from '../match/turn-order-and-hammer.js';
import { rememberTheGuards } from '../stones/free-guard-zone.js';
import { predictPath } from '../stones/predicted-path.js';
import { speedToRun } from '../stones/stone-slides-and-slows.js';
import { fadeTheGlaze } from '../sweep/glaze-fades-each-end.js';
import { weightAt } from './weight-names.js';

const HACK = -TEE_TO_TEE - LINES.hack;
const LET_GO = -TEE_TO_TEE - LINES.hog - 1;

/** The stone as it leaves the hand; the path shown while you aim starts from it too. */
export function stoneInHand(match) {
  const { broom, turn, notch } = match.aim;
  const speed = speedToRun(weightAt(notch).stops - LET_GO, sheetOf(match).friction);
  const line = Math.atan2(broom, LINES.tee - HACK);
  return {
    team: whoThrowsNext(match), live: true, turn, angle: 0,
    x: LET_GO, y: (LET_GO - HACK) * Math.tan(line), vx: speed * Math.cos(line), vy: speed * Math.sin(line),
  };
}

export function releaseFromTheHack(match) {
  const stone = stoneInHand(match);
  match.notice = null;
  if (!stone.team) {
    /** Section 4 counts the end here. */
    match.stones = [];
    match.stonesLeft = { red: STONES_EACH, gold: STONES_EACH };
    match.end++;
    fadeTheGlaze(match);
    match.notice = 'NEXT END: THE LANES STAY, A LITTLE FADED';
    return;
  }
  match.stones = match.stones.filter(({ x }) => x < LINES.back + STONE.radius);
  const thrown = 2 * STONES_EACH - match.stonesLeft.red - match.stonesLeft.gold;
  rememberTheGuards(match, stone.team, thrown + 1);
  match.stonesLeft[stone.team]--;
  stone.asThrown = predictPath(match, stone);
  match.stones.push(stone);
}
