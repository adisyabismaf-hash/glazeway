// Puts the game together: the rink from the ice up in 3D, the HUD and the screens over it, and the loop that runs them.
// The import order is deliberate: it is the order in which a reader of the source meets the game.
import { markTheLine } from './delivery/aim-and-choose-the-turn.js';
import { drawTheDelivery } from './delivery/weight-meter.js';
import { layTheSheet } from './ice/sheet-drawn-from-above.js';
import { setOutTheStones } from './stones/stones-from-both-teams.js';
import { layTheBrushTrail } from './sweep/brush-trail-lays-a-glaze-lane.js';
import { drawScoreboard, numberTheCountingStones } from './hud/scoreboard-end-hammer-score.js';
import { sendInTheSweepers } from './sweep/sweepers-follow-the-stone.js';
import { throwTheFrost } from './sweep/frost-spray.js';
import { nameTheWayAsThrown, nameTheWays, showTheSweepScrub } from './sweep/sweep-scrub-feel.js';
import { lightTheHammerRoad, tagTheBrushTrail, tagTheLaneRidden, tagTheOtherLanes } from './sweep/lane-tags.js';
import { placeTheRivalBroom } from './rival/rival-skip-sets-the-broom.js';
import { drawRivalReadsYou } from './rival/rival-reads-your-sweeping.js';
import { drawCallPill, drawYourThreeCalls, keepYourCallsUp } from './hud/call-pill.js';
import { createDroneCamera } from './camera/camera-follows-the-stone.js';
import { createJudgeCamera } from './camera/judge-camera-from-above.js';
import { drawTheCameraName } from './camera/slow-motion-near-the-tee.js';
import { drawTheEndSummary } from './screens/end-summary-screen.js';
import { lossScreen, winScreen } from './screens/win-and-loss-screens.js';
import { drawStonesLeft } from './hud/stones-left-markers.js';
import { drawKeyHints, drawSweepPrompt } from './hud/sweep-prompt.js';
import { loadTheLettering } from './hud/outlined-text.js';
import { thinkItOver } from './match/match-of-eight-ends.js';
import { startNewMatch } from './match/match-state.js';
import { titleScreen } from './screens/title-screen.js';
import { pickARinkScreen } from './screens/pick-a-rink-screen.js';
import { howToPlayScreen } from './screens/how-to-play-screen.js';
import { createMatchScreen } from './screens/match-screen.js';
import { createPauseScreen } from './screens/pause-screen.js';
import { createScreenSwitch } from './screens/screen-switch.js';
import { listenToKeyboardAndMouse } from './core/keyboard-and-mouse.js';
import { stageAMoment } from './core/staged-moments.js';
import { fitStageToWindow, runFrameLoop } from './core/frame-loop.js';
import { buildTheRink } from './world/rink-built-from-the-ice-up.js';
import { hangTheLanterns } from './world/lantern-boards.js';
import { lightTheBraziers } from './world/braziers.js';
import { gatherTheCrowd } from './world/crowd-seen-from-above.js';
import { gatherTheWinners } from './world/players-seen-from-above.js';
import { heapTheSnow } from './world/snowbanks.js';
import { plantTheFirs } from './world/snowy-firs.js';
import { lightTheRink } from './world/time-of-day.js';
import { createPainter } from './picture/painter-and-quality-tiers.js';
import { takeAShot } from './picture/four-shots.js';
import { openWebGL2 } from './picture/webgl2-check.js';
import { playTheRink } from './sound/stone-brush-and-crowd-sounds.js';

const fromTheIceUp = [
  layTheSheet, markTheLine, layTheBrushTrail, setOutTheStones, sendInTheSweepers, playTheRink, throwTheFrost, showTheSweepScrub, placeTheRivalBroom,
  hangTheLanterns, lightTheBraziers, gatherTheCrowd, gatherTheWinners, heapTheSnow, plantTheFirs, lightTheRink,
];
/** The words on the ice come last and in order of importance: each finds its place in the room that those before it leave. */
const hudPanels = [
  lightTheHammerRoad, drawScoreboard, drawStonesLeft, drawCallPill, drawRivalReadsYou, drawTheDelivery, drawTheEndSummary, drawSweepPrompt, drawTheCameraName, drawKeyHints, drawYourThreeCalls, numberTheCountingStones,
  tagTheLaneRidden, nameTheWays, tagTheBrushTrail, keepYourCallsUp, nameTheWayAsThrown, tagTheOtherLanes,
];

async function openTheGame(context) {
  await loadTheLettering();
  const hud = document.getElementById('hud');
  const input = listenToKeyboardAndMouse(hud);
  const asked = new URLSearchParams(location.search);
  const game = { input, rinkIndex: 0, view: 'judge', match: startNewMatch(0), backdrop: stageAMoment('house-of-sixteen', startNewMatch(0)) };

  const shot = asked.has('shot') ? takeAShot(asked.get('shot')) : null;
  const painter = createPainter(document.getElementById('rink'), context);
  const rink = (shot?.build ?? buildTheRink)(painter, fromTheIceUp, { judge: createJudgeCamera(), drone: createDroneCamera() });
  const matchScreen = createMatchScreen(shot?.panels ?? hudPanels);
  const screens = createScreenSwitch(game, {
    title: titleScreen,
    rinks: pickARinkScreen,
    help: howToPlayScreen,
    match: matchScreen,
    pause: createPauseScreen(matchScreen),
    win: winScreen,
    loss: lossScreen,
  });

  /** A picture that stands still must not change its fineness halfway. */
  painter.governor.lockTo(asked.get('tier') ?? (asked.has('still') || shot ? 'high' : null));
  if (asked.has('moment')) {
    stageAMoment(asked.get('moment'), game.match);
    game.view = asked.get('view') ?? game.view;
    game.still = asked.has('still');
    if (game.still) thinkItOver(game.match);
    screens.goTo('match');
  }
  if (shot) {
    Object.assign(game, shot.game);
    screens.goTo(shot.screen);
    /** The frost has to be in the air before the picture stands still. */
    for (let i = 0; i < 60; i++) rink.film(screens.shot(), shot.frost / 60, fitStageToWindow(hud));
  }
  runFrameLoop({ hud, input, screens, rink, noteFrame: painter.governor.noteFrame });
  return { game, painter, rink, screens };
}

const context = openWebGL2(document.getElementById('rink'));
/** The checks in dev/ read what is on the ice, and what a frame costs, from here. */
export const running = context ? await openTheGame(context) : null;
