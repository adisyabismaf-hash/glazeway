// Names each lane on the ice after the end that swept it, and says whose road it is now.
import { goldsCall } from '../hud/call-pill.js';
import { writeBeside } from '../hud/outlined-text.js';
import { TEAMS } from '../match/match-state.js';
import { tellTheRoad } from '../rival/rival-rides-your-lane.js';
import { glazeAt, LANE_HALF_WIDTH } from './glaze-grid-half-foot.js';

/** One tag for each end at most, and this many in all. */
const MOST_TAGS = 3;
/** The lane a stone rides lies under it or, past its own brushes, this many feet ahead. */
const PAST_THE_BRUSHES = 3.2;
/** Where the words may stand along the fresh trail, in feet behind the stone. */
const BEHIND = [4.6, 6.5, 8.5, 3];
/** From the middle of a lane to words beside it: the gap in stage units, and how far off their middle is in feet. */
const BESIDE = { gaps: [44, 99, 150], feet: 1.9 };
/** The two sides of a lane as each camera sees them: from the drone a lane runs up the picture. */
const SIDES = { judge: ['over', 'under'], drone: ['left', 'right'] };
const WHOSE = { red: 'YOUR', gold: 'GOLD\'S' };
const LANES = { red: 'YOUR LANE', gold: 'GOLD\'S BLACK ICE' };

function laneRidden({ glaze }, stone) {
  if (!stone) return null;
  const ahead = { x: stone.x + PAST_THE_BRUSHES, y: stone.y + (PAST_THE_BRUSHES * stone.vy) / (stone.vx || 1) };
  return [stone, ahead].map((spot) => glazeAt(glaze, spot).lane).find((lane) => lane && lane !== stone.lane);
}

/** isNext: the rider has only been called, and its stone is still to come. */
function whoseRoad({ team }, { hammer, stonesLeft: { red, gold } }, rider, isNext) {
  if (rider && rider !== team) return tellTheRoad(rider, team, red + gold === (isNext ? 1 : 0));
  return `${LANES[team]}, ${hammer === team ? '' : 'NOW '}A ROAD FOR ${WHOSE[hammer]} HAMMER`;
}

/** The spots of a lane that no newer sweep has taken. */
export const openStretch = ({ glaze }, lane) => lane.path.filter((spot, i) => i % 2 === 0 && glazeAt(glaze, spot).lane === lane);

export function strokeOnTheIce({ ctx, spotOf }, spots, ...strokes) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const { x, y } of spots.map(spotOf).filter(Boolean)) ctx.lineTo(x, y);
  for (const stroke of strokes) Object.assign(ctx, stroke).stroke();
  ctx.restore();
}

/** A gold light along both edges of a lane. */
export function lightTheLane(view, spots, half) {
  const edge = (side) => spots.map(({ x, y }) => ({ x, y: y + side * half }));
  strokeOnTheIce(view, [...edge(1), ...edge(-1).reverse()],
    { lineWidth: 16, strokeStyle: 'rgba(255, 190, 40, 0.35)', shadowColor: '#ffc93c', shadowBlur: 40 }, { lineWidth: 5, strokeStyle: '#ffc93c' });
}

/** The call pill then says whose road it is, and the tags need not. */
let isLit = false;

/** Your lane lights up ahead of the sweepers when gold means to bring its last stone down it. */
export function lightTheHammerRoad(view, { match }) {
  const road = goldsCall(match)?.road;
  isLit = road?.lane.team === 'red' && !match.stonesLeft.red && match.stonesLeft.gold < 2;
  if (!isLit) return;
  const from = (match.stones.find(({ live }) => live)?.x ?? -29) + 4;
  lightTheLane(view, openStretch(match, road.lane).filter(({ x }) => x > from), LANE_HALF_WIDTH);
}

/** Some of the spots in the picture: the one the tag stood on last, then from the middle outwards. */
export function fromTheMiddle(spots, tagAt, { width, height }, most) {
  const seen = spots.filter(({ x, y }) => x > 0 && x < width && y > 0 && y < height);
  const far = (spot, i) => (spot.at === tagAt ? -1 : Math.abs(i - (seen.length - 1) / 2));
  const every = Math.ceil(seen.length / most);
  return seen.map((spot, i) => ({ spot, i, far: far(spot, i) })).filter((one) => one.i % every === 0 || one.far < 0)
    .sort((a, b) => a.far - b.far).map(({ spot }) => spot);
}

/** Words may stand on their own lane, or beside it where no other lane is: there they would name the wrong one. */
const spotOn = (view, { match: { glaze }, view: camera }, lane) => (at) => {
  const isFree = (side, i) => [null, lane].includes(glazeAt(glaze, { x: at.x, y: at.y + (i * 2 - 1) * BESIDE.feet }).lane);
  return { ...view.spotOf(at), at, ways: ['on', ...SIDES[camera].filter(isFree)] };
};

/** What this frame has said so far: the ends that have their tag, and whether one of the tags tells whose road it is. */
let said = { ends: new Set(), road: false };

function tagTheLane(view, game, lane, { rider = null, isNext = false, mostSpots = 12 } = {}) {
  const name = { text: `END ${lane.end} LANE`, size: 32, face: 'display', colour: TEAMS[lane.team].words };
  const road = { text: whoseRoad(lane, game.match, rider, isNext), size: 19 };
  const spots = fromTheMiddle(openStretch(game.match, lane).map(spotOn(view, game, lane)), lane.tagAt, view, mostSpots);
  const write = (rows) => writeBeside(view, `end ${lane.end} lane`, rows, spots, { gaps: BESIDE.gaps, ways: ['on', ...SIDES[game.view]] });
  const withRoad = said.road || isLit ? null : write([name, road]);
  const place = withRoad ?? write([name]);
  if (!place) return;
  lane.tagAt = place.at;
  said.ends.add(lane.end);
  said.road ||= Boolean(withRoad);
}

const stoneOnItsWay = ({ match }) => match.stones.find(({ live }) => live);

/** The lane that the stone rides now, or that gold has called for its next one. This tag starts the frame, so it must be written before the others. */
export function tagTheLaneRidden(view, game) {
  said = { ends: new Set(), road: false };
  const stone = stoneOnItsWay(game);
  const lane = laneRidden(game.match, stone);
  if (lane) tagTheLane(view, game, lane, { rider: stone.team, mostSpots: 24 });
  const road = game.match.stage === 'call' && game.match.call?.road;
  if (road) tagTheLane(view, game, road.lane, { rider: 'gold', isNext: true, mostSpots: 24 });
}

export function tagTheBrushTrail(view, game) {
  const stone = stoneOnItsWay(game);
  if (!stone?.lane) return;
  const { path } = stone.lane;
  const trail = BEHIND.map((feet) => ({ x: stone.x - feet, y: path.findLast(({ x }) => x <= stone.x - feet)?.y })).filter(({ y }) => y !== undefined);
  const spots = trail.map(spotOn(view, game, stone.lane));
  const ways = game.view === 'judge' ? [...SIDES.judge, 'on'] : ['on', ...SIDES.drone];
  const write = (rows) => writeBeside(view, 'brush trail', rows, spots, { gaps: BESIDE.gaps, ways });
  const name = { text: 'BRUSH TRAIL', size: 32, face: 'display' };
  if (!write([name, { text: `STAYS ON THE ICE AS THE END ${game.match.end} LANE`, size: 19 }])) write([name]);
}

/** The newest lanes, first those of the team that will not have the last stone. */
export function tagTheOtherLanes(view, game) {
  const { glaze, hammer } = game.match;
  const own = stoneOnItsWay(game)?.lane;
  const isForTheRival = ({ team }) => (team === hammer ? 0 : 1);
  for (const lane of glaze.lanes.filter((one) => one !== own).reverse().sort((a, b) => isForTheRival(b) - isForTheRival(a))) {
    if (said.ends.size === MOST_TAGS) break;
    if (!said.ends.has(lane.end)) tagTheLane(view, game, lane);
  }
}
