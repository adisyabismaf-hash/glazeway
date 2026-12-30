// Holds the match still, with the ice left in view behind three choices.
import { writeOutlined } from '../hud/outlined-text.js';
import { startNewMatch } from '../match/match-state.js';
import { createChoices } from './choices-as-pills.js';
import { dimTheRink } from './screen-switch.js';

export function createPauseScreen(matchScreen) {
  const choices = createChoices(['BACK TO THE ICE', 'START AGAIN', 'LEAVE THE RINK'], (index, game, goTo) => {
    if (index === 1) game.match = startNewMatch(game.rinkIndex);
    goTo(index === 2 ? 'title' : 'match');
  });

  return {
    enter: choices.start,
    click: choices.click,
    press(game, code, goTo) {
      choices.press(game, code, goTo);
      if (code === 'Escape' || code === 'KeyP') goTo('match');
    },
    shot: (game) => ({ ...matchScreen.shot(game), still: true }),
    draw(view) {
      const [x, y] = [view.width / 2, view.height];
      dimTheRink(view, 0.5);
      writeOutlined(view, 'PAUSED', x, y * 0.26, { size: 108, face: 'display', align: 'center', name: 'pause heading' });
      choices.draw(view, 38, (i) => ({ x, y: y * 0.4 + i * 84, minWidth: 380 }));
    },
  };
}
