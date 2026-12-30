// The match itself: the 3D rink from above or from the drone, with the HUD over it.
import { aimWithTheBroom, chooseTheTurn } from '../delivery/aim-and-choose-the-turn.js';
import { setTheWeight } from '../delivery/weight-meter.js';
import { keepClear } from '../hud/hud-budget.js';
import { takeTheCall } from '../hud/call-pill.js';
import { STONE } from '../ice/sheet-measurements.js';
import { winnerOf } from '../match/count-the-end.js';
import { goAhead, playOn } from '../match/match-of-eight-ends.js';
import { whereTheSkipStands } from '../rival/rival-skip-sets-the-broom.js';
import { stoneToSweep } from '../stones/step-the-ice.js';
import { BRUSHES_AHEAD } from '../sweep/glaze-grid-half-foot.js';

/** The room a sweeper takes up beside the path, in feet: how far off its middle is, and half its length and width. */
const SWEEPER = { off: 3.1, long: 1.3, wide: 2.4, high: 4.6 };

const SKIP = { long: 1.3, wide: 1.3, high: 4.2 };

/** Half the width of the ice kept free along a line, in feet. */
const LINE = { long: 0.35, wide: 0.35, high: 0 };

/** No words are written over a stone, the sweepers, the gold skip, or the lines that show where the stone goes. */
export function keepTheIceInView({ spotOf }, match) {
  const both = [-1, 1];
  const corners = (x, y, { long, wide, high }) => both.flatMap((a) => both.flatMap((b) => [0, high].map((up) => spotOf({ x: x + a * long, y: y + b * wide, up }))));
  for (const stone of match.stones) {
    const wide = match.offers.some(({ spot: { hit, wants = hit } }) => wants === stone) ? 1.2 : STONE.radius;
    keepClear(corners(stone.x, stone.y, { long: wide, wide, high: STONE.handleTop }));
  }
  const skip = whereTheSkipStands(match);
  if (skip) for (const { x, y } of [skip.pad, skip.body]) keepClear(corners(x, y, SKIP));
  const swept = stoneToSweep(match);
  if (!swept || !match.ahead) return;
  both.forEach((side, i) => keepClear(corners(swept.x + BRUSHES_AHEAD[i], swept.y + side * SWEEPER.off, SWEEPER)));
  const { sweep, thrown, curl } = match.ahead;
  for (const { x, y } of [...sweep, ...thrown, curl.at(-1)]) if (x > swept.x + 1) keepClear(corners(x, y, LINE));
}

export function createMatchScreen(hudPanels) {
  return {
    press(game, code, goTo) {
      game.still = false;
      if (code === 'Escape' || code === 'KeyP') goTo('pause');
      if (code === 'KeyC') game.view = game.view === 'judge' ? 'drone' : 'judge';
      if (code === 'Enter' && goAhead(game.match)) return goTo(winnerOf(game.match) === 'red' ? 'win' : 'loss');
      if (game.match.stage !== 'aim') return;
      chooseTheTurn(game.match, code);
      setTheWeight(game.match, code);
      takeTheCall(game.match, code);
    },
    update(game, seconds) {
      const { match, input, still } = game;
      if (still) return;
      if (match.stage === 'aim') aimWithTheBroom(match, input, seconds);
      playOn(match, seconds, { isSweeping: input.isHeld('Space'), onTock: (tock) => match.tocks.push(tock) });
    },
    /** A picture that was asked for stands still until a key is pressed. */
    shot: ({ match, view, still }) => ({ match, view, still }),
    draw(view, game) {
      keepTheIceInView(view, game.match);
      for (const drawPanel of hudPanels) drawPanel(view, game);
    },
  };
}
