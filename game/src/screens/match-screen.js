// The match itself: the 3D rink from above or from the drone, with the HUD over it.
import { glideThePreview } from '../core/staged-moments.js';

export function createMatchScreen(hudPanels) {
  return {
    press(game, code, goTo) {
      if (code === 'Escape' || code === 'KeyP') goTo('pause');
      if (code === 'KeyC') game.view = game.view === 'judge' ? 'drone' : 'judge';
    },
    update(game, seconds) {
      game.match.sweeping = game.input.isHeld('Space');
      glideThePreview(game.match, seconds);
    },
    shot: ({ match, view }) => ({ match, view }),
    draw(view, game) {
      for (const drawPanel of hudPanels) drawPanel(view, game);
    },
  };
}
