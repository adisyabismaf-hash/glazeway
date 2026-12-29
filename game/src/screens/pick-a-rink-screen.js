// The twelve rinks of the winter league, four to a row.
import { writeOutlined } from '../hud/outlined-text.js';
import { drawPill, isInside } from '../hud/translucent-pill.js';
import { startNewMatch } from '../match/match-state.js';
import { TWELVE_RINKS } from '../world/twelve-rinks.js';
import { dimTheRink } from './screen-switch.js';

const PER_ROW = 4;
const STEPS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -PER_ROW, ArrowDown: PER_ROW };
let boxes = [];

function playOn(game, rinkIndex, goTo) {
  game.rinkIndex = rinkIndex;
  game.match = startNewMatch(rinkIndex);
  goTo('match');
}

export const pickARinkScreen = {
  press(game, code, goTo) {
    const next = game.rinkIndex + (STEPS[code] ?? 0);
    if (next >= 0 && next < TWELVE_RINKS.length) game.rinkIndex = next;
    if (code === 'Enter' || code === 'Space') playOn(game, game.rinkIndex, goTo);
    if (code === 'Escape') goTo('title');
  },

  click(game, point, goTo) {
    const hit = boxes.findIndex((box) => isInside(box, point));
    if (hit >= 0) playOn(game, hit, goTo);
  },

  draw(view, game) {
    const { width, height } = view;
    dimTheRink(view, 0.66);
    writeOutlined(view, 'PICK A RINK', width / 2, 104, { size: 96, face: 'display', align: 'center', name: 'rinks heading' });
    boxes = TWELVE_RINKS.map(({ name }, i) => {
      const column = i % PER_ROW;
      const row = Math.floor(i / PER_ROW);
      return drawPill(view, name, [{ text: name, size: 34, face: 'display' }], {
        x: width / 2 + (column - (PER_ROW - 1) / 2) * 290, y: 230 + row * 130, lit: i === game.rinkIndex, minWidth: 260,
      });
    });
    writeOutlined(view, 'ARROWS choose    ENTER plays    ESC goes back', width / 2, height - 40, { size: 24, colour: '#cfe6f3', align: 'center', name: 'rinks keys' });
  },
};
