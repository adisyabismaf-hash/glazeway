// Sets how hard the stone is thrown, and shows the weight, the turn and the keys while you aim.
import { TEAMS } from '../match/match-state.js';
import { whoThrowsNext } from '../match/turn-order-and-hammer.js';
import { drawPill } from '../hud/translucent-pill.js';
import { isSliding } from '../stones/step-the-ice.js';
import { NOTCHES, WEIGHTS, weightAt } from './weight-names.js';

export function setTheWeight({ aim }, code) {
  const step = { ArrowUp: 1, ArrowDown: -1 }[code] ?? 0;
  aim.notch = Math.max(0, Math.min(NOTCHES - 1, aim.notch + step));
}

export function drawTheDelivery(view, { match }) {
  if (match.notice) drawPill(view, 'notice', [{ size: 30, face: 'display', text: match.notice, colour: '#ffd98a' }], { x: view.width / 2, y: 118 });
  if (isSliding(match)) return;
  const team = TEAMS[whoThrowsNext(match)];
  const picked = weightAt(match.aim.notch);
  const names = WEIGHTS.map(({ name }) => (name === picked.name ? { text: picked.label, colour: team?.words } : { text: name, colour: '#9fbccf' }));
  const turn = { text: match.aim.turn > 0 ? 'IN-TURN ↷' : 'OUT-TURN ↶', colour: team?.words };
  drawPill(view, 'delivery', team ? [
    { size: 34, face: 'display', gap: 22, parts: [...names, turn] },
    { size: 20, text: 'UP DOWN weight    LEFT RIGHT broom    T turn    ENTER throws' },
  ] : [{ size: 34, face: 'display', text: 'ENTER CLEARS THE ICE' }], { x: view.width / 2, y: view.height - 92 });
}
