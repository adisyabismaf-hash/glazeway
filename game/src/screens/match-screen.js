// The match itself: the 3D rink from above or from the drone, with the HUD over it.
import { aimWithTheBroom, chooseTheTurn } from '../delivery/aim-and-choose-the-turn.js';
import { releaseFromTheHack } from '../delivery/release-from-the-hack.js';
import { setTheWeight } from '../delivery/weight-meter.js';
import { playTheStone } from '../sound/stone-brush-and-crowd-sounds.js';
import { isSliding, stepTheIce } from '../stones/step-the-ice.js';

export function createMatchScreen(hudPanels) {
  return {
    press(game, code, goTo) {
      if (code === 'Escape' || code === 'KeyP') goTo('pause');
      if (code === 'KeyC') game.view = game.view === 'judge' ? 'drone' : 'judge';
      if (isSliding(game.match)) return;
      chooseTheTurn(game.match, code);
      setTheWeight(game.match, code);
      if (code === 'Enter') releaseFromTheHack(game.match);
    },
    update(game, seconds) {
      game.match.sweeping = game.input.isHeld('Space');
      if (isSliding(game.match)) stepTheIce(game.match, seconds, playTheStone);
      else aimWithTheBroom(game.match, game.input, seconds);
    },
    shot: ({ match, view }) => ({ match, view }),
    draw(view, game) {
      for (const drawPanel of hudPanels) drawPanel(view, game);
    },
  };
}
