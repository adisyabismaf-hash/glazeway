// The scoreboard: which end it is, who holds the hammer, the score, and what each end gave.
import { drawPill } from './translucent-pill.js';

const TEAM_NAMES = { red: 'RED', gold: 'GOLD' };

export function endLabel(match) {
  return match.end > match.ends ? 'EXTRA END' : `END ${match.end} / ${match.ends}`;
}

export function scoreOfEnds(match) {
  const score = { red: 0, gold: 0 };
  for (const { team, points } of match.endResults) if (team) score[team] += points;
  return score;
}

function perEndLine(match) {
  const played = match.endResults.map(({ team, points }) => (team ? `${TEAM_NAMES[team][0]}${points}` : '0'));
  while (played.length < match.ends) played.push('·');
  return played.join('   ');
}

export function drawScoreboard(view, { match }) {
  const score = scoreOfEnds(match);
  drawPill(view, 'scoreboard', [
    { text: `${endLabel(match)}     HAMMER ${TEAM_NAMES[match.hammer]}     SCORE ${score.red} – ${score.gold}`, size: 34 },
    { text: perEndLine(match), size: 20, colour: '#cfe6f3' },
  ], { x: view.width / 2, y: 14 });
}
