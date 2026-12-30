// The idea of the game and its keys in six lines.
import { writeOutlined } from '../hud/outlined-text.js';
import { dimTheRink } from './screen-switch.js';

const LINES = [
  'Slide your stones to rest nearer the button than any gold stone.',
  'LEFT and RIGHT aim, UP and DOWN pick the weight, T the turn, ENTER throws.',
  'HOLD SPACE to sweep: the stone runs farther and curls less.',
  'Every sweep leaves a lane that stays all match: yours clear, gold\'s black.',
  'Black ice is faster and straighter, and it fades more slowly.',
  'Any stone can ride a lane. Yours is a road for gold\'s hammer too.',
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
      writeOutlined(view, line, width / 2, 250 + i * 70, { size: 32, face: 'plain', align: 'center', name: `help line ${i + 1}` }));
    writeOutlined(view, 'ENTER goes back', width / 2, height - 40, { size: 24, colour: '#cfe6f3', align: 'center', name: 'help keys' });
  },
};
