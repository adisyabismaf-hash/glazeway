// The calls of the two skips by name: gold's in a pill, and the three of your own as numbers on the ice.
import { weightAt } from '../delivery/weight-names.js';
import { TEAMS } from '../match/match-state.js';
import { tellTheRoad } from '../rival/rival-rides-your-lane.js';
import { isSliding } from '../stones/step-the-ice.js';
import { writeBeside } from './outlined-text.js';
import { drawPill } from './translucent-pill.js';

const tellTheTurn = ({ turn }) => (turn > 0 ? 'IN-TURN' : 'OUT-TURN');

/** What gold has called for its own stone or, while yours slides, means to play after it. */
export function goldsCall(match) {
  if (match.stage === 'call') return match.call;
  if (!isSliding(match)) return null;
  return match.thrown?.team === 'gold' ? match.call : match.plan;
}

export function drawCallPill(view, { match }) {
  const call = goldsCall(match);
  if (!call) return;
  const { stonesLeft: { red, gold }, stage } = match;
  const isLast = red === 0 && gold === (stage === 'call' || call === match.plan ? 1 : 0);
  const road = call.road && { text: tellTheRoad('gold', call.road.lane.team, isLast), colour: TEAMS.red.words };
  drawPill(view, 'gold skip calls', [
    { size: 34, face: 'display', parts: [{ text: call === match.plan ? 'GOLD SKIP CALLS NEXT' : 'GOLD SKIP CALLS', colour: TEAMS.gold.words }, { text: call.name, before: 14 }] },
    { size: 21, gap: 24, parts: [{ text: `${call.weight} WEIGHT` }, { text: tellTheTurn(call.aim) }, road].filter(Boolean) },
  ], { x: view.width / 2, y: 110 });
}

/** 1, 2 and 3 set your broom, turn and weight as your skip calls it. You can still change all three. */
export function takeTheCall(match, code) {
  const call = match.offers[Number(code.replace('Digit', '')) - 1];
  if (!call) return;
  const { broom, turn, notch } = call.aim;
  Object.assign(match, { call, aim: { broom, turn, notch } });
}

/** Written where each stone would go, so that you see them against the lanes. */
export function drawYourThreeCalls(view, { match }) {
  if (match.stage !== 'aim') return;
  match.offers.forEach((call, i) => {
    const isTaken = call === match.call;
    const spot = view.spotOf(call.spot.hit ?? call.spot);
    const name = { text: `${i + 1}  ${call.name}`, size: 28, face: 'display', colour: isTaken ? '#ffffff' : TEAMS.red.words };
    const how = { text: `${weightAt(call.aim.notch).label} WEIGHT, ${tellTheTurn(call.aim)}`, size: 19 };
    if (spot) writeBeside(view, `call ${i + 1}`, [name, how], [spot], { gaps: [30, 70, 120, 180], tied: true }) ?? writeBeside(view, `call ${i + 1}`, [name], [spot], { gaps: [30, 70, 120, 180, 240], tied: true });
  });
}
