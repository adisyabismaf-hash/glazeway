// The idea of the game in four lines.
import { writeOutlined } from '../hud/outlined-text.js';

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
    const { ctx, width, height } = view;
    ctx.fillStyle = '#16334a';
    ctx.fillRect(0, 0, width, height);
    writeOutlined(view, 'HOW TO PLAY', width / 2, 130, { size: 60, align: 'center', name: 'help heading' });
    LINES.forEach((line, i) =>
      writeOutlined(view, line, width / 2, 270 + i * 84, { size: 30, align: 'center', name: `help line ${i + 1}` }));
    writeOutlined(view, 'ENTER goes back', width / 2, height - 44, { size: 22, colour: '#cfe6f3', align: 'center', name: 'help keys' });
  },
};
