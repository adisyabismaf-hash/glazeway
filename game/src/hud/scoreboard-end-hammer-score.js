// The scoreboard: which end it is, who holds the hammer, the score, and what each end gave.
import { countTheEnd, scoreOfEnds } from '../match/count-the-end.js';
import { TEAMS } from '../match/match-state.js';
import { writeBeside } from './outlined-text.js';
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

/** When an end is over the stones that count are numbered, the nearest to the button first. */
export function numberTheCountingStones(view, { match }) {
  if (match.stage !== 'count' && match.stage !== 'over') return;
  countTheEnd(match.stones).counting.forEach((stone, i) => writeBeside(view, `counts ${i + 1}`, [{ text: `${i + 1}`, size: 44, face: 'display', colour: TEAMS[stone.team].words }], [view.spotOf(stone)], { gaps: [24, 40] }));
}
