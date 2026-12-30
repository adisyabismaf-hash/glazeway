// The scoreboard: which end it is, who holds the hammer, the score, and what each end gave.
import { countTheEnd, scoreOfEnds } from '../match/count-the-end.js';
import { TEAMS } from '../match/match-state.js';
import { claimHudSpace } from './hud-budget.js';
import { writeBeside, writeOutlined } from './outlined-text.js';
import { drawPill } from './translucent-pill.js';

const QUIET = '#b9d4e6';
const BIG = 44;
const ROOM = 34;
const MOST_MARKS = 10;

export function endLabel(match) {
  return match.end > match.ends ? 'EXTRA END' : `END ${match.end} / ${match.ends}`;
}

/** One mark for each end: who scored and how much, an arrow for a steal, a word for a blank end, a dot for one still to come. */
function perEndMarks(match) {
  const marks = match.endResults.slice(-MOST_MARKS).map(({ team, points, stole }) => (team ? { text: `${TEAMS[team].name} ${stole ? '▲' : ''}${points}`, colour: TEAMS[team].words } : { text: 'BLANK', colour: QUIET }));
  while (marks.length < match.ends) marks.push({ text: '·', colour: QUIET });
  return marks;
}

export function drawScoreboard(view, { match }) {
  const score = scoreOfEnds(match);
  const hammer = TEAMS[match.hammer];
  drawPill(view, 'scoreboard', [
    {
      size: BIG, face: 'display',
      parts: [
        { text: endLabel(match) },
        { text: 'HAMMER ', before: ROOM }, { text: hammer.name, colour: hammer.words },
        { text: 'SCORE ', before: ROOM }, { text: `${score.red}`, colour: TEAMS.red.words }, { text: ' – ' }, { text: `${score.gold}`, colour: TEAMS.gold.words },
      ],
    },
    { size: 21, face: 'label', gap: 17, parts: perEndMarks(match) },
  ], { x: view.width / 2, y: 14 });
}

/** The board after a match, as a club hangs it: a row for each team, a column for each end, a dot by whoever had the hammer, and what the hammer was worth. */
export function drawTheLineScore(view, { endResults }, { x, y }) {
  const [names, column, row] = [86, 38, 25];
  const width = names + endResults.length * column + 84;
  const write = (text, across, down, colour, more) => writeOutlined(view, text, x + across, y + down * row, { size: 25, align: 'center', colour, ...more });
  const count = (test) => endResults.filter(test).length;
  const score = scoreOfEnds({ endResults });
  write('END', 0, 0, QUIET, { align: 'left' });
  write('SCORE', width - 34, 0, QUIET);
  endResults.forEach((result, i) => write(`${i + 1}`, names + (i + 0.5) * column, 0, QUIET));
  const worth = ['red', 'gold'].map((team, i) => {
    const { name, words } = TEAMS[team];
    write(name, 0, i + 1, words, { align: 'left' });
    write(`${score[team]}`, width - 34, i + 1, words, { size: 29, face: 'display' });
    endResults.forEach((result, end) => write(`${result.team === team ? result.points : 0}${result.hammer === team ? '•' : ''}`, names + (end + 0.5) * column, i + 1, result.team === team ? words : QUIET));
    return `${name} SCORED ${count((end) => end.hammer === team && end.team === team)} OF ${count((end) => end.hammer === team)}, STOLE ${count((end) => end.stole && end.team === team)}`;
  });
  write(`• HAMMER: ${worth.join('   ')}`, 0, 3.1, QUIET, { size: 21, align: 'left', name: 'hammer stats' });
  claimHudSpace('line score', { x, y: y - row / 2, width, height: row * 3 });
}

/** When an end is over the stones that count are numbered, the nearest to the button first. */
export function numberTheCountingStones(view, { match }) {
  if (match.stage !== 'count' && match.stage !== 'over') return;
  countTheEnd(match.stones).counting.forEach((stone, i) => writeBeside(view, `counts ${i + 1}`, [{ text: `${i + 1}`, size: 44, face: 'display', colour: TEAMS[stone.team].words }], [view.spotOf(stone)], { gaps: [24, 40] }));
}
