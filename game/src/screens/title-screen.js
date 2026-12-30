// The first screen: the name, the promise, what is in the game and how it is played, beside a stone that is swept home again and again.
import { stageAMoment } from '../core/staged-moments.js';
import { writeOutlined } from '../hud/outlined-text.js';
import { startNewMatch } from '../match/match-state.js';
import { isSliding, stepTheIce } from '../stones/step-the-ice.js';
import { createChoices } from './choices-as-pills.js';

const HOW_TO = [
  ['LEFT  RIGHT', 'aim at your skip\'s broom'],
  ['ENTER', 'throws: time the bar for the weight'],
  ['HOLD SPACE', 'sweep: farther and straighter'],
  ['LANES', 'stay all match and carry any stone, gold\'s too'],
];
const LEFT = 64;
/** Seconds the stone lies still before it comes again. */
const REST = 3;

const choices = createChoices(['PLAY', 'HOW TO PLAY'], (index, game, goTo) => goTo(['rinks', 'help'][index]));

/** Dusk on the side of the words, clear air on the side of the match. */
export function dimTheWordSide({ ctx, width, height }) {
  const dusk = ctx.createLinearGradient(0, 0, width, 0);
  dusk.addColorStop(0, 'rgba(6, 18, 36, 0.86)');
  dusk.addColorStop(0.42, 'rgba(6, 18, 36, 0.58)');
  dusk.addColorStop(0.72, 'rgba(6, 18, 36, 0)');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, width, height);
}

export const titleScreen = {
  enter: choices.start,
  click: choices.click,
  press(game, code, goTo) {
    choices.press(game, code, goTo);
    if (code === 'KeyH') goTo('help');
  },

  update(game, seconds) {
    const { backdrop } = game;
    stepTheIce(backdrop, seconds);
    backdrop.clock = isSliding(backdrop) ? 0 : backdrop.clock + seconds;
    if (backdrop.clock > REST) game.backdrop = stageAMoment('house-of-sixteen', startNewMatch(0));
  },

  shot: (game) => ({ match: game.backdrop, view: 'drone', shift: 0.2 }),

  draw(view) {
    const { height } = view;
    dimTheWordSide(view);
    writeOutlined(view, 'GLAZEWAY', LEFT - 6, height * 0.2, { size: 214, face: 'display', name: 'game name' });
    writeOutlined(view, 'the ice remembers every sweep', LEFT, height * 0.36, { size: 37, face: 'plain', colour: '#d5efff', name: 'tagline' });
    writeOutlined(view, '12 RINKS · 6 SHEETS · 8 ENDS · 16 STONES · 48 SHOT CALLS', LEFT, height * 0.42, { size: 27, colour: '#ffd98a', name: 'scale' });
    choices.draw(view, 40, (i) => ({ x: LEFT, y: height * 0.47 + i * 78, align: 'left', minWidth: 330 }));
    HOW_TO.forEach(([key, what], i) => {
      const y = height * 0.71 + i * 32;
      writeOutlined(view, key, LEFT, y, { size: 25, colour: '#ffd98a', name: key });
      writeOutlined(view, what, LEFT + 134, y, { size: 22, face: 'plain', name: what });
    });
    writeOutlined(view, 'UP and DOWN choose    ENTER goes on', LEFT, height - 44, { size: 24, colour: '#cfe6f3', name: 'title keys' });
  },
};
