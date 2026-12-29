// Puts the game together: the rink from the ice up in 3D, the HUD and the screens over it, and the loop that runs them.
// The import order is deliberate: it is the order in which a reader of the source meets the game.
import { markTheLine } from './delivery/aim-and-choose-the-turn.js';
import { drawTheDelivery } from './delivery/weight-meter.js';
import { layTheSheet } from './ice/sheet-drawn-from-above.js';
import { setOutTheStones } from './stones/stones-from-both-teams.js';
import { layTheBrushTrail } from './sweep/brush-trail-lays-a-glaze-lane.js';
import { drawScoreboard } from './hud/scoreboard-end-hammer-score.js';
import { sendInTheSweepers } from './sweep/sweepers-follow-the-stone.js';
import { showTheSweepScrub } from './sweep/sweep-scrub-feel.js';
import { placeTheRivalBroom } from './rival/rival-skip-sets-the-broom.js';
import { drawRivalReadsYou } from './rival/rival-reads-your-sweeping.js';
import { drawStonesLeft } from './hud/stones-left-markers.js';
import { drawKeyHints, drawSweepPrompt } from './hud/sweep-prompt.js';
import { loadTheLettering } from './hud/outlined-text.js';
import { startNewMatch } from './match/match-state.js';
import { titleScreen } from './screens/title-screen.js';
import { pickARinkScreen } from './screens/pick-a-rink-screen.js';
import { howToPlayScreen } from './screens/how-to-play-screen.js';
import { createMatchScreen } from './screens/match-screen.js';
import { createPauseScreen } from './screens/pause-screen.js';
import { createScreenSwitch } from './screens/screen-switch.js';
import { listenToKeyboardAndMouse } from './core/keyboard-and-mouse.js';
import { stageAMoment } from './core/staged-moments.js';
import { runFrameLoop } from './core/frame-loop.js';
import { buildTheRink } from './world/rink-built-from-the-ice-up.js';
import { hangTheLanterns } from './world/lantern-boards.js';
import { lightTheBraziers } from './world/braziers.js';
import { gatherTheCrowd } from './world/crowd-seen-from-above.js';
import { heapTheSnow } from './world/snowbanks.js';
import { plantTheFirs } from './world/snowy-firs.js';
import { lightTheRink } from './world/time-of-day.js';
import { createPainter } from './picture/painter-and-quality-tiers.js';
import { openWebGL2 } from './picture/webgl2-check.js';

const fromTheIceUp = [
  layTheSheet, markTheLine, layTheBrushTrail, setOutTheStones, sendInTheSweepers, showTheSweepScrub, placeTheRivalBroom,
  hangTheLanterns, lightTheBraziers, gatherTheCrowd, heapTheSnow, plantTheFirs, lightTheRink,
];
const hudPanels = [drawScoreboard, drawStonesLeft, drawRivalReadsYou, drawTheDelivery, drawSweepPrompt, drawKeyHints];

async function openTheGame(context) {
  await loadTheLettering();
  const hud = document.getElementById('hud');
  const input = listenToKeyboardAndMouse(hud);
  const asked = new URLSearchParams(location.search);
  const game = { input, rinkIndex: 0, view: 'judge', match: startNewMatch(0), backdrop: stageAMoment('house-of-sixteen', startNewMatch(0)) };

  const painter = createPainter(document.getElementById('rink'), context);
  const rink = buildTheRink(painter, fromTheIceUp);
  const matchScreen = createMatchScreen(hudPanels);
  const screens = createScreenSwitch(game, {
    title: titleScreen,
    rinks: pickARinkScreen,
    help: howToPlayScreen,
    match: matchScreen,
    pause: createPauseScreen(matchScreen),
  });

  painter.governor.lockTo(asked.get('tier'));
  if (asked.has('moment')) {
    stageAMoment(asked.get('moment'), game.match);
    game.view = asked.get('view') ?? game.view;
    screens.goTo('match');
  }
  runFrameLoop({ hud, input, screens, rink, noteFrame: painter.governor.noteFrame });
  return { game, painter, rink, screens };
}

const context = openWebGL2(document.getElementById('rink'));
/** The checks in dev/ read what is on the ice, and what a frame costs, from here. */
export const running = context ? await openTheGame(context) : null;
