// Puts the game together: the picture of a match from the ice up, the screens, and the loop that runs them.
// The import order is deliberate: it is the order in which a reader of the source meets the game.
import { drawSheetFromAbove } from './ice/sheet-drawn-from-above.js';
import { drawHouseUnderTheIce } from './ice/house-rings-under-the-ice.js';
import { drawStonesFromBothTeams } from './stones/stones-from-both-teams.js';
import { drawBrushTrail } from './sweep/brush-trail-lays-a-glaze-lane.js';
import { drawScoreboard } from './hud/scoreboard-end-hammer-score.js';
import { drawRivalBroom } from './rival/rival-skip-sets-the-broom.js';
import { drawRivalReadsYou } from './rival/rival-reads-your-sweeping.js';
import { drawSweepScrub } from './sweep/sweep-scrub-feel.js';
import { drawStonesLeft } from './hud/stones-left-markers.js';
import { drawSweepPrompt } from './hud/sweep-prompt.js';
import { drawKeyHints } from './hud/key-hints.js';
import { startNewMatch } from './match/match-state.js';
import { titleScreen } from './screens/title-screen.js';
import { pickARinkScreen } from './screens/pick-a-rink-screen.js';
import { howToPlayScreen } from './screens/how-to-play-screen.js';
import { createMatchScreen } from './screens/match-screen.js';
import { createPauseScreen } from './screens/pause-screen.js';
import { createScreenSwitch } from './screens/screen-switch.js';
import { listenToKeyboardAndMouse } from './core/keyboard-and-mouse.js';
import { runFrameLoop } from './core/frame-loop.js';

const iceUpwards = [
  drawSheetFromAbove,
  drawHouseUnderTheIce,
  drawBrushTrail,
  drawStonesFromBothTeams,
  drawSweepScrub,
  drawRivalBroom,
];
const hudPanels = [drawScoreboard, drawStonesLeft, drawRivalReadsYou, drawSweepPrompt, drawKeyHints];

const canvas = document.getElementById('rink');
const input = listenToKeyboardAndMouse(canvas);
const game = { input, rinkIndex: 0, match: startNewMatch(0) };

const matchScreen = createMatchScreen(iceUpwards, hudPanels);
const screens = createScreenSwitch(game, {
  title: titleScreen,
  rinks: pickARinkScreen,
  help: howToPlayScreen,
  match: matchScreen,
  pause: createPauseScreen(matchScreen),
});

runFrameLoop(canvas, input, screens);
