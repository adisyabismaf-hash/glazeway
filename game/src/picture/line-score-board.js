// The line score over the pictures, as it hangs in a club: a row for each team, a column for each end, the end being played lit up,
// the total, and a hammer by the team that has the last stone.
import { claimHudSpace } from '../hud/hud-budget.js';
import { writeOutlined } from '../hud/outlined-text.js';
import { scoreOfEnds } from '../match/count-the-end.js';
import { TEAMS } from '../match/match-state.js';

const NAMES = 292;
const COLUMN = 57;
const TOTAL = 114;
const ROWS = [44, 48, 48];
const TOP = 14;
const QUIET = '#d3e3f0';
const LIT = '#ffe08a';

function drawAHammer(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.6);
  for (const [grow, wood, steel] of [[3, '#04101f', '#04101f'], [0, '#e0a25a', '#f4f9fd']]) {
    ctx.fillStyle = wood;
    ctx.fillRect(-3.5 - grow, -8 - grow, 7 + 2 * grow, 29 + 2 * grow);
    ctx.fillStyle = steel;
    ctx.fillRect(-15 - grow, -19 - grow, 30 + 2 * grow, 13 + 2 * grow);
  }
  ctx.restore();
}

export function drawTheLineScoreBoard(view, { match }) {
  const { ctx } = view;
  const { end, ends, endResults, hammer } = match;
  const width = NAMES + ends * COLUMN + TOTAL;
  const height = ROWS.reduce((sum, row) => sum + row, 0) + 6;
  const left = (view.width - width) / 2;
  const middles = ROWS.map((row, i) => TOP + 3 + ROWS.slice(0, i).reduce((sum, one) => sum + one, 0) + row / 2);
  const columnAt = (i) => left + NAMES + (i + 0.5) * COLUMN;
  const fill = (style, x, y, wide, high, round = 0) => {
    ctx.beginPath();
    ctx.roundRect(x, y, wide, high, round);
    ctx.fillStyle = style;
    ctx.fill();
  };
  const write = (text, x, y, more) => writeOutlined(view, text, x, y, { size: 46, face: 'display', align: 'center', ...more });

  fill('rgba(7, 24, 44, 0.80)', left, TOP, width, height, 14);
  fill('rgba(196, 24, 36, 0.55)', left, middles[1] - ROWS[1] / 2, NAMES, ROWS[1]);
  fill('rgba(214, 138, 8, 0.55)', left, middles[2] - ROWS[2] / 2, NAMES, ROWS[2]);
  fill(LIT, columnAt(end - 1) - COLUMN / 2, TOP, COLUMN, height);
  for (const y of middles.slice(1)) fill('rgba(214, 238, 250, 0.45)', left, y - ROWS[1] / 2 - 1, width, 2);

  const dark = { colour: '#06182c', outline: LIT };
  write(`END ${end} OF ${ends}`, left + 18, middles[0], { align: 'left', size: 44, colour: LIT });
  write('TOTAL', left + width - TOTAL / 2, middles[0], { size: 42, colour: QUIET });
  for (let i = 0; i < ends; i++) write(`${i + 1}`, columnAt(i), middles[0], { size: 42, colour: QUIET, ...(i === end - 1 && dark) });
  const score = scoreOfEnds(match);
  ['red', 'gold'].forEach((team, i) => {
    const y = middles[i + 1];
    const { name, words } = TEAMS[team];
    write(name, left + 18, y, { align: 'left', size: 50, colour: '#ffffff' });
    endResults.forEach((result, at) => write(`${result.team === team ? result.points : 0}`, columnAt(at), y, { colour: result.team === team ? words : '#8ea6ba' }));
    write(`${score[team]}`, left + width - TOTAL / 2, y, { size: 54, colour: words });
    if (team !== hammer) return;
    drawAHammer(ctx, left + 134, y);
    write('HAMMER', left + 158, y, { align: 'left', size: 42, colour: '#ffffff' });
  });
  claimHudSpace('line score', { x: left, y: TOP, width, height });
}
