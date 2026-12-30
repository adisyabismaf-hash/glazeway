// Sets how hard the stone is thrown, and shows the weight, the turn and the keys while you aim.
import { TEAMS } from '../match/match-state.js';
import { goldsCall } from '../hud/call-pill.js';
import { drawPill } from '../hud/translucent-pill.js';
import { NOTCHES, WEIGHTS, weightAt } from './weight-names.js';

export function setTheWeight({ aim }, code) {
  const step = { ArrowUp: 1, ArrowDown: -1 }[code] ?? 0;
  aim.notch = Math.max(0, Math.min(NOTCHES - 1, aim.notch + step));
}

export function drawTheDelivery(view, { match }) {
  const { stage, notice, aim } = match;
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
