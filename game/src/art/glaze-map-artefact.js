// The GLAZE MAP: the whole match as one picture. For each end one lane lies on fresh ice again, the lane that won the match
// glows gold, and a thin line shows the way of every other stone that was swept.
import { writeBeside } from '../hud/outlined-text.js';
import { tellTheEnd } from '../match/count-the-end.js';
import { TEAMS } from '../match/match-state.js';
import { turningPoint } from '../match/turning-point.js';
import { layAgain } from '../sweep/glaze-grid-half-foot.js';
import { fromTheMiddle, openStretch } from '../sweep/lane-tags.js';

/** The picture begins here, in feet along the sheet; a lane counts as near the house with this many half feet in it. */
const WEST = -25;
const NEAR = 12;
/** Drawn narrower than they were swept, so that all find room. */
const HALF_WIDTH = 0.6;

const iceOf = ({ path }) => path.filter(({ x }) => x > WEST);

/** From each end the lane that shows most ice of its own beside those already picked. The winning one is picked first and lies on top, the longest at the bottom. */
function oneForEachEnd(lanes, winning) {
  const picked = [winning].filter(Boolean);
  const isTaken = ({ column, y }) => picked.some(({ path }) => path.some((spot) => spot.column === column && Math.abs(spot.y - y) < 2 * HALF_WIDTH));
  const ownIce = (lane) => iceOf(lane).filter((spot) => !isTaken(spot)).length;
  for (const [end, swept] of Map.groupBy(lanes, (lane) => lane.end)) {
    if (end !== winning?.end) picked.push(swept.map((lane) => ({ lane, ice: ownIce(lane) })).reduce((a, b) => (b.ice > a.ice ? b : a)).lane);
  }
  const depth = (lane) => (lane === winning ? -1 : iceOf(lane).length);
  return picked.sort((a, b) => depth(b) - depth(a));
}

/** A match to be filmed, not played, with the stones as they lay at the last. won is the end that the glowing lane stands for: the turning point, if a lane of it came near the house. */
export function makeTheGlazeMap(match) {
  const turn = turningPoint(match);
  const wins = match.endResults.map((result, i) => ({ ...result, end: i + 1 })).filter(({ team }) => team === turn.team).reverse();
  const sweptIn = ({ end }) => match.glaze.lanes.filter((lane) => lane.end === end);
  const won = [turn, ...wins, ...[turn, ...wins].flatMap((win) => sweptIn(win).map((lane) => ({ ...win, lane })))].find(({ lane }) => lane && iceOf(lane).length > NEAR);
  const shown = oneForEachEnd(match.glaze.lanes, won?.lane);
  const others = match.glaze.lanes.filter((lane) => !shown.includes(lane));
  return { ...match, stage: 'map', call: null, plan: null, offers: [], thrown: null, thinking: null, sweeping: false, glaze: layAgain(shown, HALF_WIDTH), turn, won, others };
}

function strokeOnTheIce({ ctx, spotOf }, spots, ...strokes) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const { x, y } of spots.map(spotOf).filter(Boolean)) ctx.lineTo(x, y);
  for (const stroke of strokes) Object.assign(ctx, stroke).stroke();
  ctx.restore();
}

/** nameAll: a lane with no room for its name gets it on the bare ice beside the lanes, tied to it by a line. */
export function drawTheGlazeMap(view, map, nameAll) {
  for (const lane of map.others) strokeOnTheIce(view, iceOf(lane), { lineWidth: 2, globalAlpha: 0.3, strokeStyle: TEAMS[lane.team].stone });
  const winning = map.won && map.glaze.lanes.at(-1);
  if (winning) {
    const edge = (side) => iceOf(winning).map(({ x, y }) => ({ x, y: y + side * HALF_WIDTH }));
    strokeOnTheIce(view, [...edge(1), ...edge(-1).reverse()],
      { lineWidth: 16, strokeStyle: 'rgba(255, 190, 40, 0.35)', shadowColor: '#ffc93c', shadowBlur: 40 }, { lineWidth: 5, strokeStyle: '#ffc93c' });
  }
  for (const lane of map.glaze.lanes.toReversed()) {
    const rows = [{ text: `END ${lane.end} LANE`, size: 28, face: 'display', colour: TEAMS[lane.team].words }];
    if (lane === winning) rows.splice(0, 1, { ...rows[0], size: 40, colour: '#ffe08a' }, { text: `END ${map.won.end}: ${tellTheEnd(map.won)}`, size: 21 });
    const spotsOn = (path) => fromTheMiddle(path.map((at) => ({ ...view.spotOf(at), at })), null, view, 16);
    const name = `map end ${lane.end}`;
    writeBeside(view, name, rows, spotsOn(openStretch(map, lane)), { gaps: [0], ways: ['on'] })
      ?? (nameAll && writeBeside(view, name, rows, spotsOn(iceOf(lane)), { gaps: [80, 120, 170, 230], ways: ['over', 'under'], tied: true }));
  }
}
