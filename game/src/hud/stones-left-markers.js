// How many stones each team still has to throw this end, as a row of small stones: full ones to come, empty ones thrown.
import { STONES_EACH, TEAMS } from '../match/match-state.js';
import { claimHudSpace } from './hud-budget.js';
import { setLettering, writeOutlined } from './outlined-text.js';
import { pourTheGlass } from './translucent-pill.js';

const EDGE = 16;
const TOP = 38;
const HIGH = 46;
const PAD = 18;
const STEP = 23;
const RADIUS = 10;
const LETTERS = 32;

function smallStone(ctx, x, y, colour, toCome) {
  ctx.beginPath();
  ctx.arc(x, y, RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = toCome ? '#46515c' : 'rgba(8, 24, 44, 0.30)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = toCome ? '#e8f2f8' : 'rgba(232, 242, 248, 0.55)';
  ctx.stroke();
  if (!toCome) return;
  ctx.beginPath();
  ctx.arc(x, y, RADIUS * 0.60, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
}

/** direction is 1 for a row that grows to the right from the left edge and -1 for the mirror image. */
function drawRow(view, team, left, direction) {
  const { ctx } = view;
  const { name, stone, words } = TEAMS[team];
  setLettering(ctx, LETTERS, 'display');
  const wide = ctx.measureText(name).width;
  const length = PAD * 2 + wide + 12 + RADIUS * 2 + STEP * (STONES_EACH - 1);
  const box = { x: direction > 0 ? EDGE : view.width - EDGE - length, y: TOP - HIGH / 2, width: length, height: HIGH };
  pourTheGlass(ctx, box);
  const start = direction > 0 ? box.x + PAD : box.x + length - PAD;
  writeOutlined(view, name, start, TOP, { size: LETTERS, face: 'display', colour: words, align: direction > 0 ? 'left' : 'right' });
  const first = start + direction * (wide + 12 + RADIUS);
  for (let i = 0; i < STONES_EACH; i++) smallStone(ctx, first + direction * i * STEP, TOP, stone, i < left);
  claimHudSpace(`${team} stones left`, box);
}

export function drawStonesLeft(view, { match }) {
  drawRow(view, 'red', match.stonesLeft.red, 1);
  drawRow(view, 'gold', match.stonesLeft.gold, -1);
}
