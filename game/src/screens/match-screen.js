// The match itself: the 3D rink from above or from the drone, with the HUD over it.
import { aimWithTheBroom, chooseTheTurn } from '../delivery/aim-and-choose-the-turn.js';
import { releaseFromTheHack } from '../delivery/release-from-the-hack.js';
import { setTheWeight } from '../delivery/weight-meter.js';
import { keepClear } from '../hud/hud-budget.js';
import { STONE } from '../ice/sheet-measurements.js';
import { playTheStone } from '../sound/stone-brush-and-crowd-sounds.js';
import { isSliding, stepTheIce, stoneToSweep } from '../stones/step-the-ice.js';
import { BRUSHES_AHEAD } from '../sweep/glaze-grid-half-foot.js';

/** The room a sweeper takes up beside the path, in feet: how far off its middle is, and half its length and width. */
const SWEEPER = { off: 3.1, long: 1.3, wide: 2.4, high: 4.6 };

/** Half the width of the ice kept free along a line, in feet. */
const LINE = { long: 0.35, wide: 0.35, high: 0 };

/** No words are written over a stone, the two sweepers, or the lines that show where the stone goes. */
function keepTheIceInView({ spotOf }, match) {
  const both = [-1, 1];
  const corners = (x, y, { long, wide, high }) => both.flatMap((a) => both.flatMap((b) => [0, high].map((up) => spotOf({ x: x + a * long, y: y + b * wide, up }))));
  for (const { x, y } of match.stones) keepClear(corners(x, y, { long: STONE.radius, wide: STONE.radius, high: STONE.handleTop }));
  const swept = stoneToSweep(match);
  if (!swept || !match.ahead) return;
  both.forEach((side, i) => keepClear(corners(swept.x + BRUSHES_AHEAD[i], swept.y + side * SWEEPER.off, SWEEPER)));
  const { sweep, thrown, curl } = match.ahead;
  for (const { x, y } of [...sweep, ...thrown, curl.at(-1)]) if (x > swept.x + 1) keepClear(corners(x, y, LINE));
}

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
      keepTheIceInView(view, game.match);
      for (const drawPanel of hudPanels) drawPanel(view, game);
    },
  };
}
