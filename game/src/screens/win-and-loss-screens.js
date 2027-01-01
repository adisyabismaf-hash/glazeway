// How the match ended. A win shows its GLAZE MAP from above; a loss shows the TURNING POINT from the drone, and what to try NEXT TIME.
import { drawTheGlazeMap, makeTheGlazeMap } from '../art/glaze-map-artefact.js';
import { writeOutlined } from '../hud/outlined-text.js';
import { drawScoreboard } from '../hud/scoreboard-end-hammer-score.js';
import { tellTheMatch } from '../match/count-the-end.js';
import { startNewMatch, TEAMS } from '../match/match-state.js';
import { nextTime, tellTheTurn } from '../match/turning-point.js';
import { createChoices } from './choices-as-pills.js';
import { keepTheIceInView } from './match-screen.js';
import { dimTheRink } from './screen-switch.js';
import { dimTheWordSide } from './title-screen.js';

const QUIET = '#d5efff';
const LEFT = 40;
/** The snow above and below the sheet, where the words of a win stand. */
const BAND = 108;

function drawTheWin(view, map) {
  const { width, height } = view;
  const right = { colour: QUIET, align: 'right' };
  dimTheRink({ ...view, height: BAND }, 0.8);
  view.ctx.translate(0, height - BAND);
  dimTheRink({ ...view, height: BAND }, 0.8);
  view.ctx.translate(0, BAND - height);
  writeOutlined(view, tellTheMatch(map), LEFT, 56, { size: 76, face: 'display', colour: TEAMS.red.words, name: 'result' });
  writeOutlined(view, 'GLAZE MAP', width - LEFT, 44, { size: 60, face: 'display', align: 'right', name: 'glaze map' });
  writeOutlined(view, `${map.glaze.lanes.length + map.others.length} BRUSH TRAILS IN ${map.end} ENDS`, width - LEFT, 90, { ...right, size: 21, name: 'brush trails' });
  drawScoreboard(view, { match: map }, { left: LEFT, top: height - 106, size: 0.5, over: true });
}

function drawTheLoss(view, map) {
  dimTheWordSide(view);
  writeOutlined(view, tellTheMatch(map), LEFT, 72, { size: 84, face: 'display', colour: TEAMS.gold.words, name: 'result' });
  [['TURNING POINT', tellTheTurn(map.turn)], ['NEXT TIME', nextTime(map.turn)]].forEach(([heading, lines], i) => {
    const y = 190 + i * 150;
    writeOutlined(view, heading, LEFT, y, { size: 50, face: 'display', name: heading });
    lines.forEach((line, row) => writeOutlined(view, line, LEFT, y + 42 + row * 32, { size: 27, colour: row ? QUIET : '#ffe08a', name: line }));
  });
  drawScoreboard(view, { match: map }, { left: LEFT, top: 488, size: 0.55, over: true });
}

function createResultScreen(again, camera, drawTheWords, placeOf) {
  let map = null;
  const choices = createChoices([again, 'PICK A RINK'], (index, game, goTo) => {
    if (index === 0) game.match = startNewMatch(game.rinkIndex);
    goTo(index === 0 ? 'match' : 'rinks');
  });
  return {
    enter({ match }) {
      map = makeTheGlazeMap(match);
      choices.start();
    },
    click: choices.click,
    press(game, code, goTo) {
      choices.press(game, code, goTo);
      if (code === 'Escape') goTo('title');
    },
    shot: ({ still }) => ({ match: map, still, ...camera }),
    draw(view) {
      drawTheWords(view, map);
      choices.draw(view, 34, (i) => ({ ...placeOf(view, i), minWidth: 210 }));
      keepTheIceInView(view, map);
      drawTheGlazeMap(view, map, camera.view === 'judge');
    },
  };
}

export const winScreen = createResultScreen('PLAY AGAIN', { view: 'judge' }, drawTheWin, ({ width, height }, i) => ({ x: width - LEFT - (1 - i) * 226, y: height - 88, align: 'right' }));
export const lossScreen = createResultScreen('RETRY', { view: 'drone', shift: 0.2 }, drawTheLoss, ({ height }, i) => ({ x: LEFT + i * 226, y: height - 140, align: 'left' }));
