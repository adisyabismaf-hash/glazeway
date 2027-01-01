// The scoreboard, as a club hangs it: a row for each team, a column for each end, the total, and a hammer by who holds it.
import { countTheEnd, scoreOfEnds } from '../match/count-the-end.js';
import { TEAMS } from '../match/match-state.js';
import { claimHudSpace } from './hud-budget.js';
import { writeBeside, writeOutlined } from './outlined-text.js';

const [NAMES, COLUMN, TOTAL, HIGH] = [292, 57, 114, 146];
const ROWS = [25, 71, 119];
const QUIET = '#d3e3f0';
const LIT = '#ffe08a';
const DARK = '#04101f';
/** Rim, handle and head: colour, x, y, width, height. */
const HAMMER = [[DARK, -6.5, -11, 13, 35], [DARK, -18, -22, 36, 19], ['#e0a25a', -3.5, -8, 7, 29], ['#f4f9fd', -15, -19, 30, 13]];

/** In extra ends the first ends make room. When it is over all are there, with a dot by whoever had the hammer. */
export function drawScoreboard(view, { match }, { left, top = 8, size = 0.68, over = false } = {}) {
  const { ctx } = view;
  const { end, ends, endResults, hammer } = match;
  const columns = over ? endResults.length : ends;
  const first = over ? 0 : Math.max(0, end - ends);
  const width = NAMES + columns * COLUMN + TOTAL;
  const from = left ?? (view.width - width * size) / 2;
  const fill = (style, x, y, wide, high, round = 0) => {
    ctx.beginPath();
    ctx.roundRect(from + x * size, top + y * size, wide * size, high * size, round * size);
    ctx.fillStyle = style;
    ctx.fill();
  };
  const write = (text, x, row, tall, colour, more) => writeOutlined(view, `${text}`, from + x * size, top + ROWS[row] * size, { size: tall * size, face: 'display', align: 'center', colour, ...more });
  const columnAt = (i) => NAMES + (i - first + 0.5) * COLUMN;
  const atLeft = { align: 'left' };

  fill('rgba(7, 24, 44, 0.80)', 0, 0, width, HIGH, 14);
  fill('rgba(196, 24, 36, 0.55)', 0, 47, NAMES, 48);
  fill('rgba(214, 138, 8, 0.55)', 0, 95, NAMES, 48);
  if (!over) fill(LIT, columnAt(end - 1) - COLUMN / 2, 0, COLUMN, HIGH);
  for (const y of [46, 94]) fill('rgba(214, 238, 250, 0.45)', 0, y, width, 2);

  write(over ? 'END' : end > ends ? 'EXTRA END' : `END ${end} OF ${ends}`, 18, 0, 44, LIT, atLeft);
  write('TOTAL', width - TOTAL / 2, 0, 42, QUIET);
  for (let i = first; i < first + columns; i++) write(i + 1, columnAt(i), 0, 42, QUIET, !over && i === end - 1 && { colour: '#06182c', outline: LIT });
  ['red', 'gold'].forEach((team, i) => {
    const { name, words } = TEAMS[team];
    const row = i + 1;
    write(name, 18, row, 50, '#ffffff', atLeft);
    endResults.slice(first).forEach((told, at) => write(`${told.team === team ? told.points : 0}${over && told.hammer === team ? '•' : ''}`, columnAt(first + at), row, 46, told.team === team ? words : '#8ea6ba'));
    write(scoreOfEnds(match)[team], width - TOTAL / 2, row, 54, words);
    if (over || team !== hammer) return;
    ctx.save();
    ctx.translate(from + 134 * size, top + ROWS[row] * size);
    ctx.scale(size, size);
    ctx.rotate(0.6);
    for (const [colour, ...part] of HAMMER) {
      ctx.fillStyle = colour;
      ctx.fillRect(...part);
    }
    ctx.restore();
    write('HAMMER', 158, row, 42, '#ffffff', atLeft);
  });
  claimHudSpace('line score', { x: from, y: top, width: width * size, height: HIGH * size });
  if (!over) return;
  const worth = ['red', 'gold'].map((team) => {
    const had = endResults.filter((told) => told.hammer === team);
    return `${TEAMS[team].name} SCORED ${had.filter((told) => told.team === team).length} OF ${had.length}, STOLE ${endResults.filter((told) => told.stole && told.team === team).length}`;
  });
  writeOutlined(view, `• HAMMER: ${worth.join('   ')}`, from, top + HIGH * size + 16, { size: 21, colour: QUIET, name: 'hammer stats' });
}

/** When an end is over the stones that count are numbered, the nearest to the button first. */
export function numberTheCountingStones(view, { match }) {
  if (match.stage !== 'count' && match.stage !== 'over') return;
  countTheEnd(match.stones).counting.forEach((stone, i) => writeBeside(view, `counts ${i + 1}`, [{ text: `${i + 1}`, size: 44, face: 'display', colour: TEAMS[stone.team].words }], [view.spotOf(stone)], { gaps: [24, 40] }));
}
