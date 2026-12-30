// The power bar: a marker runs over the four weights, and ENTER throws at the one it is on.
import { TEAMS } from '../match/match-state.js';
import { goldsCall } from '../hud/call-pill.js';
import { writeOutlined } from '../hud/outlined-text.js';
import { drawPill } from '../hud/translucent-pill.js';
import { markAt, NOTCHES, WEIGHTS } from './weight-names.js';

/** Your own mark, for the weight you mean to throw; the line on the ice is drawn for it. */
export function setTheWeight({ aim }, code) {
  const step = { ArrowUp: 1, ArrowDown: -1 }[code] ?? 0;
  aim.notch = Math.max(0, Math.min(NOTCHES - 1, aim.notch + step));
}

export function drawTheDelivery(view, { match }) {
  const { stage, notice, aim } = match;
  if (notice && !goldsCall(match)) drawPill(view, 'notice', [{ size: 30, face: 'display', text: notice, colour: '#ffd98a' }], { x: view.width / 2, y: 112 });
  if (stage !== 'aim') return;
  const { words } = TEAMS.red;
  const { x, y, width } = drawPill(view, 'delivery', [
    { size: 52, text: '' },
    { size: 20, gap: 22, parts: [{ text: aim.turn > 0 ? 'IN-TURN ↷' : 'OUT-TURN ↶', colour: words }, { text: '1 2 3 calls    LEFT RIGHT broom    T turn    UP DOWN your mark    ENTER throws' }] },
  ], { x: view.width / 2, y: view.height - 112, minWidth: 720 });
  const wide = (width - 72) / NOTCHES;
  const fill = (from, notches, colour, more = 0) => {
    view.ctx.fillStyle = colour;
    view.ctx.fillRect(x + 36 + from * wide, y + 38 - more, notches * wide, 20 + 2 * more);
  };
  WEIGHTS.forEach(({ name }, i) => {
    for (let touch = 0; touch < 3; touch++) fill(i * 3 + touch, touch < 2 ? 0.96 : 0.86, 'rgba(6, 20, 38, 0.75)');
    writeOutlined(view, name, x + 36 + (i * 3 + 1.5) * wide, y + 24, { size: 26, face: 'display', align: 'center' });
  });
  fill(aim.notch, 0.92, words);
  fill(markAt(match) - 0.1, 0.2, '#0d2038', 7);
  fill(markAt(match) - 0.05, 0.1, '#ffffff', 5);
}
