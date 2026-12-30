// What the end that was just played gave, who has the hammer now, and at the last who won.
import { drawPill } from '../hud/translucent-pill.js';
import { tellTheEnd, tellTheMatch, winnerOf } from '../match/count-the-end.js';
import { TEAMS } from '../match/match-state.js';
import { hammerAfter } from '../match/turn-order-and-hammer.js';

export function drawTheEndSummary(view, { match }) {
  const isOver = match.stage === 'over';
  if (!isOver && match.stage !== 'count') return;
  const result = match.endResults.at(-1);
  const hammer = hammerAfter(match.hammer, result);
  const next = isOver ? 'THE MATCH IS OVER' : `THE HAMMER ${hammer === match.hammer ? 'STAYS WITH' : 'GOES TO'} ${TEAMS[hammer].name}`;
  const key = isOver ? `ENTER shows the ${winnerOf(match) === 'red' ? 'GLAZE MAP' : 'TURNING POINT'}` : 'ENTER opens the next end';
  drawPill(view, 'result', [
    { size: 56, face: 'display', text: isOver ? tellTheMatch(match) : tellTheEnd(result), colour: TEAMS[result.team]?.words },
    { size: 22, gap: 26, parts: [{ text: next }, { text: key, colour: '#ffd98a' }] },
  ], { x: view.width / 2, y: view.height - 116 });
}
