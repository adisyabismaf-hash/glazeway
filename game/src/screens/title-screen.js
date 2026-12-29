// The first screen: the name, the promise, and two ways on.
import { writeOutlined } from '../hud/outlined-text.js';
import { drawPill, isInside } from '../hud/translucent-pill.js';

const CHOICES = [
  { label: 'PLAY', leadsTo: 'rinks' },
  { label: 'HOW TO PLAY', leadsTo: 'help' },
];
let chosen = 0;
let boxes = [];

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

  draw(view) {
    const { ctx, width, height } = view;
    ctx.fillStyle = '#16334a';
    ctx.fillRect(0, 0, width, height);
    writeOutlined(view, 'GLAZEWAY', width / 2, height * 0.3, { size: 124, align: 'center', name: 'game name' });
    writeOutlined(view, 'the ice remembers every sweep', width / 2, height * 0.43, { size: 36, colour: '#bfe6f7', align: 'center', name: 'tagline' });
    boxes = CHOICES.map(({ label }, i) =>
      drawPill(view, label, [{ text: label, size: 32 }], { x: width / 2, y: height * 0.56 + i * 84, lit: i === chosen, minWidth: 340 }));
    writeOutlined(view, 'UP and DOWN choose   ENTER goes on', width / 2, height - 44, { size: 22, colour: '#cfe6f3', align: 'center', name: 'title keys' });
  },
};
