// The scoreboard: which end it is, who holds the hammer, the score, and what each end gave.
import { TEAMS } from '../match/match-state.js';
import { drawPill } from './translucent-pill.js';

const QUIET = '#b9d4e6';
const BIG = 44;
const ROOM = 34;

export function endLabel(match) {
  return match.end > match.ends ? 'EXTRA END' : `END ${match.end} / ${match.ends}`;
}

export function scoreOfEnds(match) {
  const score = { red: 0, gold: 0 };
  for (const { team, points } of match.endResults) if (team) score[team] += points;
  return score;
}

/** One mark for each end: who scored and how much, a 0 for a blank end, a dot for one still to come. */
function perEndMarks(match) {
  const marks = match.endResults.map(({ team, points }) => (team ? { text: `${TEAMS[team].name} ${points}`, colour: TEAMS[team].words } : { text: 'BLANK', colour: QUIET }));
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
