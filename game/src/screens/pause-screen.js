// Holds the match still, with the ice left in view behind three choices.
import { writeOutlined } from '../hud/outlined-text.js';
import { drawPill, isInside } from '../hud/translucent-pill.js';
import { startNewMatch } from '../match/match-state.js';
import { dimTheRink } from './screen-switch.js';

const CHOICES = ['BACK TO THE ICE', 'START AGAIN', 'LEAVE THE RINK'];

export function createPauseScreen(matchScreen) {
  let chosen = 0;
  let boxes = [];

  function choose(game, index, goTo) {
    if (index === 1) game.match = startNewMatch(game.rinkIndex);
    goTo(index === 2 ? 'title' : 'match');
  }

  return {
    enter() { chosen = 0; },
    press(game, code, goTo) {
      if (code === 'ArrowDown') chosen = (chosen + 1) % CHOICES.length;
      if (code === 'ArrowUp') chosen = (chosen + CHOICES.length - 1) % CHOICES.length;
      if (code === 'Enter' || code === 'Space') choose(game, chosen, goTo);
      if (code === 'Escape' || code === 'KeyP') goTo('match');
    },
    click(game, point, goTo) {
      const hit = boxes.findIndex((box) => isInside(box, point));
      if (hit >= 0) choose(game, hit, goTo);
    },
    shot: (game) => ({ ...matchScreen.shot(game), still: true }),
    draw(view) {
      dimTheRink(view, 0.5);
      writeOutlined(view, 'PAUSED', view.width / 2, view.height * 0.26, { size: 108, face: 'display', align: 'center', name: 'pause heading' });
      boxes = CHOICES.map((label, i) =>
        drawPill(view, label, [{ text: label, size: 38, face: 'display' }], { x: view.width / 2, y: view.height * 0.4 + i * 84, lit: i === chosen, minWidth: 380 }));
    },
  };
}
