// The four pictures in screenshots/, taken by the game itself: open it with ?shot=1, 2, 3 or 4. Each is a match set up by the game's own
// rules, thrown and swept by its own physics, with gold's calls thought out by its own skip.
import { setTheEnd, stone, throwOne } from '../core/staged-moments.js';
import { releaseFromTheHack } from '../delivery/release-from-the-hack.js';
import { claimHudSpace } from '../hud/hud-budget.js';
import { drawKeyHints, drawSweepPrompt } from '../hud/sweep-prompt.js';
import { writeOutlined } from '../hud/outlined-text.js';
import { takeTheCall } from '../hud/call-pill.js';
import { isInTheHouse } from '../ice/sheet-measurements.js';
import { thinkItOver } from '../match/match-of-eight-ends.js';
import { startNewMatch, TEAMS } from '../match/match-state.js';
import { hammerAfter } from '../match/turn-order-and-hammer.js';
import { drawTheCameraName } from '../camera/slow-motion-near-the-tee.js';
import { nameTheWayAsThrown } from '../sweep/sweep-scrub-feel.js';
import { stepTheIce } from '../stones/step-the-ice.js';

const RED = { team: 'red', notch: 4 };
const GOLD = { team: 'gold', notch: 4 };

/** The first six ends of every shot, and then these. */
function resultsWith(match, ...last) {
  let hammer = 'gold';
  match.endResults = [...match.endResults.slice(0, 6), ...last].map((result) => {
    const told = { ...result, hammer, stole: Boolean(result.team) && result.team !== hammer };
    hammer = hammerAfter(hammer, told);
    return told;
  });
}

/** 1: red's last stone of end 7 is swept home down the lane of end 4, and gold means to bring its hammer down the same road. */
function cover() {
  const match = startNewMatch(0);
  setTheEnd(match, { stonesLeft: { red: 0, gold: 1 }, sweeping: true }, [
    { ...RED, end: 2, broom: -6.8, turn: 1, from: -60, to: -9 },
    { ...RED, end: 4, broom: 3.6, turn: -1, from: -93, to: -1.5 },
    { ...GOLD, end: 5, broom: -5.4, turn: 1, from: -36, to: 1 },
  ], [
    stone('red', -1.7, 3.8, 2.2), stone('gold', 2.0, 3.7, 1.1), stone('red', 0.1, 2.7, -0.7), stone('gold', -2.5, -2.4, 0.2),
    stone('red', 1.4, -3.3, 2.7), stone('gold', 2.8, -1.5, -1.3), stone('red', 2.6, -4.2, 1.6), stone('red', -9.4, 4.4, -0.4), stone('gold', -10.6, -1.9, 0.9),
    stone('gold', 7.55, 6.7, 0),
  ]);
  match.stones.push(match.thrown = throwOne(match, { ...RED, end: 7, stops: -6, broom: 3.2, turn: -1, from: -48, to: 99 }, -17));
  match.stage = 'rest';
  return match;
}

/** 2: Riverbend in the evening. Your skip offers three calls, a draw is on its way and being swept, and gold, who has seen where you sweep, will answer it. */
function calls() {
  const match = startNewMatch(1);
  setTheEnd(match, { stonesLeft: { red: 3, gold: 3 } }, [
    { ...GOLD, end: 3, broom: 5.2, turn: -1, from: -40, to: -1 },
    ...[[4, -4.5], [5, -4.2], [6, -4.5]].map(([end, broom]) => ({ ...RED, end, broom, turn: 1, from: -70, to: -2 })),
  ], [
    stone('gold', -0.7, 1.7, 0.4), stone('red', 3.2, 0.5, 2.2), stone('gold', 1.7, -5.3, 1.1), stone('red', 0.9, -2.1, -0.7), stone('gold', 1.8, 1.4, 0.2),
    stone('red', 3.6, -3.6, 1.6), stone('red', -10, 4.4, 0.9),
  ]);
  thinkItOver(match);
  match.offers.forEach((call, i) => { if (call.family === 'DRAW') takeTheCall(match, `Digit${i + 1}`); });
  /** Thrown light on purpose, for the brushes to bring it home. */
  match.aim.stops = -7.2;
  match.aim.broom -= 0.7;
  releaseFromTheHack(match);
  const { thrown } = match;
  match.stage = 'rest';
  while (thrown.x < -17) {
    match.sweeping = thrown.x > -90;
    stepTheIce(match, 1 / 120);
  }
  return match;
}

/** Eight ends of lanes, side by side from board to board. */
const FAN = [[RED, 1, 4.83], [GOLD, -1, -5.52], [RED, -1, -2.99], [RED, 1, 0.94], [GOLD, -1, -1.95], [GOLD, 1, 3.57], [GOLD, -1, -0.32], [RED, 1, -0.96]];
const lanesOfTheMatch = () => FAN.map(([team, turn, broom], i) => ({ ...team, end: i + 1, turn, broom, from: -80, to: -2 + (i % 3) * 2 }));

/** 3: red wins with the hammer, and the whole match lies on the ice as a glaze map. */
function win() {
  const match = startNewMatch(0);
  setTheEnd(match, { end: 9 }, lanesOfTheMatch(), [
    stone('red', 0.3, -0.4, 0.4), stone('red', -1.5, 0.9, 2.2), stone('gold', 2.7, 1.9, 1.1), stone('gold', -3.2, -2.6, -0.7), stone('red', 4.2, -2.4, 0.2), stone('gold', -9.8, 1.2, 0.9),
  ]);
  resultsWith(match, { team: 'gold', points: 2 }, { team: 'red', points: 2, lane: match.glaze.lanes.at(-1) });
  return Object.assign(match, { end: 8, stage: 'over', stonesLeft: { red: 0, gold: 0 } });
}

/** 4: gold steals the last end down a lane that red had swept. */
function loss() {
  const match = startNewMatch(1);
  setTheEnd(match, { end: 9 }, lanesOfTheMatch(), [
    stone('gold', 0.3, 0.4, 0.4), stone('gold', -0.7, 2.4, 2.2), stone('red', 2.7, 1.9, 1.1), stone('red', -3.2, -2.6, -0.7), stone('gold', 4.2, -2.4, 0.2), stone('red', -9.8, 1.2, 0.9),
  ]);
  resultsWith(match, { team: 'gold', points: 1 }, { team: 'gold', points: 2, lane: match.glaze.lanes[3] });
  return Object.assign(match, { end: 8, stage: 'over', stonesLeft: { red: 0, gold: 0 } });
}

/** The words of the cover: what gold is about to do with your lane, the promise of the game, and what is in it. */
function drawTheCover(view, { match }) {
  const { width, height } = view;
  const road = [['YOUR LANE', TEAMS.red.words], [' = ', '#ffffff'], ['GOLD\'S HAMMER ROAD', TEAMS.gold.words]];
  let x = 440;
  for (const [text, colour] of road) {
    writeOutlined(view, text, x, 641, { size: 64, face: 'display', colour });
    x += view.ctx.measureText(text).width;
  }
  claimHudSpace('hammer road', { x: 440, y: 609, width: x - 440, height: 64 });
  writeOutlined(view, `HOUSE: ${match.stones.filter(isInTheHouse).length} STONES`, width - 28, 146, { size: 32, face: 'display', align: 'right', name: 'house' });
  writeOutlined(view, 'the ice remembers every sweep', width / 2 + 28, height - 78, { size: 38, face: 'plain', colour: '#d5efff', align: 'center', name: 'tagline' });
  writeOutlined(view, '12 RINKS · 6 SHEETS · 8 ENDS · 16 STONES · 48 SHOT CALLS', width / 2 + 28, height - 32, { size: 31, colour: '#ffd98a', align: 'center', name: 'scale' });
}

const LEFT_OUT = [drawKeyHints, drawSweepPrompt, drawTheCameraName];
const SHOTS = {
  1: { set: cover, screen: 'match', view: 'judge', frost: 1, panels: ([light, scoreboard, ...others]) => [light, scoreboard, drawTheCover, ...others.filter((panel) => !LEFT_OUT.includes(panel))] },
  2: { set: calls, screen: 'match', view: 'drone', frost: 1, panels: (panels) => panels.filter((panel) => ![drawKeyHints, nameTheWayAsThrown].includes(panel)) },
  3: { set: win, screen: 'win', frost: 7 },
  4: { set: loss, screen: 'loss', frost: 7 },
};

/** { game, screen, frost, panels }: what to put in the running game, which screen to show, for how many seconds the frost has flown and settled, and the words. */
export function takeAShot(number) {
  if (!SHOTS[number]) throw new Error(`no shot ${number}; there are ${Object.keys(SHOTS).join(', ')}`);
  const { set, screen, view, frost, panels = (all) => all } = SHOTS[number];
  const match = set();
  if (screen === 'match') thinkItOver(match);
  return { game: { match, view, rinkIndex: match.rinkIndex, still: true }, screen, frost, panels };
}
