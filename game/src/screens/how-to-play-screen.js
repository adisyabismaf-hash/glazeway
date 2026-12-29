// The idea of the game in four lines.
import { writeOutlined } from '../hud/outlined-text.js';
import { dimTheRink } from './screen-switch.js';

const LINES = [
  'Slide your stones to rest nearer the button than any gold stone.',
  'HOLD SPACE to sweep: the stone runs farther and curls less.',
  'Every sweep leaves a glaze lane that stays for the match.',
  'Any stone can ride a lane. So can the rival, with the last stone.',
];

export const howToPlayScreen = {
  press(game, code, goTo) {
    if (code === 'Enter' || code === 'Space' || code === 'Escape') goTo('title');
  },
  click(game, point, goTo) { goTo('title'); },

  draw(view) {
    const { width, height } = view;
    dimTheRink(view, 0.72);
    writeOutlined(view, 'HOW TO PLAY', width / 2, 130, { size: 96, face: 'display', align: 'center', name: 'help heading' });
    LINES.forEach((line, i) =>
      writeOutlined(view, line, width / 2, 280 + i * 84, { size: 32, face: 'plain', align: 'center', name: `help line ${i + 1}` }));
    writeOutlined(view, 'ENTER goes back', width / 2, height - 40, { size: 24, colour: '#cfe6f3', align: 'center', name: 'help keys' });
  },
};
