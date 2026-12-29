// The first screen: the name, the promise and two ways on, beside a match in full swing.
import { writeOutlined } from '../hud/outlined-text.js';
import { drawPill, isInside } from '../hud/translucent-pill.js';

const CHOICES = [
  { label: 'PLAY', leadsTo: 'rinks' },
  { label: 'HOW TO PLAY', leadsTo: 'help' },
];
const LEFT = 64;
let chosen = 0;
let boxes = [];

/** Dusk on the side of the words, clear air on the side of the match. */
function dimTheWordSide({ ctx, width, height }) {
  const dusk = ctx.createLinearGradient(0, 0, width, 0);
  dusk.addColorStop(0, 'rgba(6, 18, 36, 0.86)');
  dusk.addColorStop(0.42, 'rgba(6, 18, 36, 0.58)');
  dusk.addColorStop(0.72, 'rgba(6, 18, 36, 0)');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, width, height);
}

export const titleScreen = {
  enter() { chosen = 0; },

  press(game, code, goTo) {
    if (code === 'ArrowDown') chosen = (chosen + 1) % CHOICES.length;
    if (code === 'ArrowUp') chosen = (chosen + CHOICES.length - 1) % CHOICES.length;
    if (code === 'Enter' || code === 'Space') goTo(CHOICES[chosen].leadsTo);
    if (code === 'KeyH') goTo('help');
  },

  click(game, point, goTo) {
    const hit = boxes.findIndex((box) => isInside(box, point));
    if (hit >= 0) goTo(CHOICES[hit].leadsTo);
  },

  shot: (game) => ({ match: game.backdrop, view: 'drone', shift: 0.2 }),

  draw(view) {
    const { height } = view;
    dimTheWordSide(view);
    writeOutlined(view, 'GLAZEWAY', LEFT - 6, height * 0.27, { size: 214, face: 'display', name: 'game name' });
    writeOutlined(view, 'the ice remembers every sweep', LEFT, height * 0.43, { size: 37, face: 'plain', colour: '#d5efff', name: 'tagline' });
    boxes = CHOICES.map(({ label }, i) =>
      drawPill(view, label, [{ text: label, size: 44, face: 'display' }], { x: LEFT, y: height * 0.53 + i * 88, align: 'left', lit: i === chosen, minWidth: 330 }));
    writeOutlined(view, 'UP and DOWN choose    ENTER goes on', LEFT, height - 44, { size: 24, colour: '#cfe6f3', name: 'title keys' });
  },
};
