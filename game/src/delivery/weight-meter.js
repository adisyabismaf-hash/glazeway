// Sets how hard the stone is thrown, and shows the weight, the turn and the keys while you aim.
import { TEAMS } from '../match/match-state.js';
import { scoreOfEnds, tellTheEnd } from '../match/count-the-end.js';
import { hammerAfter } from '../match/turn-order-and-hammer.js';
import { goldsCall } from '../hud/call-pill.js';
import { drawPill } from '../hud/translucent-pill.js';
import { NOTCHES, WEIGHTS, weightAt } from './weight-names.js';

export function setTheWeight({ aim }, code) {
  const step = { ArrowUp: 1, ArrowDown: -1 }[code] ?? 0;
  aim.notch = Math.max(0, Math.min(NOTCHES - 1, aim.notch + step));
}

/** What an end gave, and at the last who won, with the key that leads on. */
function tellTheResult(match) {
  const result = match.endResults.at(-1);
  const { red, gold } = scoreOfEnds(match);
  const hammer = hammerAfter(match.hammer, result);
  if (match.stage === 'count') return { result, words: tellTheEnd(result), next: `THE HAMMER ${hammer === match.hammer ? 'STAYS WITH' : 'GOES TO'} ${TEAMS[hammer].name}`, key: 'ENTER opens the next end' };
  return { result, words: `${tellTheEnd(result)}  ${red > gold ? 'RED' : 'GOLD'} WINS ${Math.max(red, gold)} – ${Math.min(red, gold)}`, next: 'THE MATCH IS OVER', key: 'ENTER leaves the ice' };
}

export function drawTheDelivery(view, { match }) {
  const { stage, notice, aim } = match;
  if (stage === 'count' || stage === 'over') {
    const { result, words, next, key } = tellTheResult(match);
    drawPill(view, 'result', [{ size: 56, face: 'display', text: words, colour: TEAMS[result.team]?.words }, { size: 22, gap: 26, parts: [{ text: next }, { text: key, colour: '#ffd98a' }] }], { x: view.width / 2, y: view.height - 116 });
  }
  if (notice && !goldsCall(match)) drawPill(view, 'notice', [{ size: 30, face: 'display', text: notice, colour: '#ffd98a' }], { x: view.width / 2, y: 112 });
  if (stage !== 'aim') return;
  const { words } = TEAMS.red;
  const picked = weightAt(aim.notch);
  const names = WEIGHTS.map(({ name }) => (name === picked.name ? { text: picked.label, colour: words } : { text: name, colour: '#9fbccf' }));
  drawPill(view, 'delivery', [
    { size: 34, face: 'display', gap: 22, parts: [...names, { text: aim.turn > 0 ? 'IN-TURN ↷' : 'OUT-TURN ↶', colour: words }] },
    { size: 20, text: '1 2 3 your skip\'s calls    UP DOWN weight    LEFT RIGHT broom    T turn    ENTER throws' },
  ], { x: view.width / 2, y: view.height - 92 });
}
