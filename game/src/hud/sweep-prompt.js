// Says which key sweeps and where each line leads, and lights up while it is held; the other keys stand in the corner.
import { writeOutlined } from './outlined-text.js';
import { drawPill } from './translucent-pill.js';
import { stoneToSweep } from '../stones/step-the-ice.js';
import { TEAMS } from '../match/match-state.js';
import { waysAhead } from '../sweep/sweep-scrub-feel.js';

export function drawSweepPrompt(view, { match }) {
  const stone = stoneToSweep(match);
  if (!stone || !match.ahead) return;
  const { sweeping, aim, ahead: { farther, straighter } } = match;
  const change = `${Math.max(0, farther).toFixed(1)} FT FARTHER, ${straighter.toFixed(1)} FT STRAIGHTER`;
  const isGold = stone.team === 'gold';
  const waiting = isGold ? [{ text: 'GOLD LETS IT CURL', colour: TEAMS.gold.words }] : [{ text: aim.threw ? `${aim.threw}: ` : '', colour: TEAMS.red.words }, { text: 'HOLD SPACE', colour: '#ffd98a' }, { text: 'TO SWEEP', before: 10 }];
  const parts = sweeping ? [{ text: isGold ? 'GOLD SWEEPS:' : 'SWEEPING:' }, { text: change, before: 12 }] : waiting;
  const legend = waysAhead(match).map(({ text, colour }) => ({ text, colour }));
  drawPill(view, 'sweep prompt', [{ size: 34, face: 'display', parts }, { size: 21, gap: 26, parts: legend }], { x: view.width / 2, y: view.height - 92, glass: sweeping ? 'amber' : 'plain', minWidth: 380 });
}

export function drawKeyHints(view, game) {
  const hints = [`C ${game.view === 'judge' ? 'drone camera' : 'view from above'}`, 'M sound', 'ESC pause'];
  hints.forEach((text, i) => writeOutlined(view, text, 24, view.height - 30 - (hints.length - 1 - i) * 27, { size: 22, colour: '#dcecf6', name: `hint ${text}` }));
}
