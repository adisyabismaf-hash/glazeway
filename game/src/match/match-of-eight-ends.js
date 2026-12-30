// Runs a match from its first stone to its last, with one more end for as long as it is level.
// Its stages: aim (you), call (the gold skip), slide, rest, count (an end is over) and over.
import { offerThreeCalls } from '../calls/forty-eight-shot-calls.js';
import { judgeTheShot } from '../calls/judge-the-shot.js';
import { slowNearTheTee } from '../camera/slow-motion-near-the-tee.js';
import { releaseFromTheHack } from '../delivery/release-from-the-hack.js';
import { markAt, stopsAt, weightAt } from '../delivery/weight-names.js';
import { BREATH, planTheCalls, thinkOn } from '../rival/rival-chooses-a-call.js';
import { goldSweeps } from '../rival/rival-decides-to-sweep.js';
import { deliverForGold } from '../rival/rival-delivers-a-stone.js';
import { laneRidden } from '../rival/rival-rides-your-lane.js';
import { isSliding, stepTheIce } from '../stones/step-the-ice.js';
import { fadeTheGlaze } from '../sweep/glaze-fades-each-end.js';
import { resultOf, scoreOfEnds } from './count-the-end.js';
import { STONES_EACH } from './match-state.js';
import { hammerAfter, whoThrowsNext } from './turn-order-and-hammer.js';

/** Seconds a stone lies still before the next turn, and seconds the gold skip's call is up before the stone comes. */
const REST = 1.2;
const CALL = 2.4;

function enter(match, stage) {
  Object.assign(match, { stage, clock: 0, thinking: null });
  if (stage === 'aim') Object.assign(match, { aim: { ...match.redAim, stops: undefined }, call: null, offers: [], thinking: planTheCalls(match, 'red') });
  if (stage === 'call') Object.assign(match, { redAim: { ...match.aim }, call: null, notice: null, thinking: planTheCalls(match, 'gold') });
  if (stage !== 'slide' || !match.thrown) return;
  match.thrown.rode = laneRidden(match, match.thrown.asThrown ?? [], match.thrown.team)?.lane;
  if (match.thrown.team === 'red' && whoThrowsNext(match)) match.thinking = lookAhead(match);
}

/** The gold skip looks one stone ahead: to the ice as it will lie after yours, if nobody sweeps it. */
function* lookAhead(match) {
  const copies = new Map(match.stones.map((stone) => [stone, { ...stone }]));
  const before = match.before.map((one) => ({ ...one, stone: copies.get(one.stone) }));
  const later = { ...match, stones: [...copies.values()], before, sweeping: false };
  for (let step = 1; isSliding(later); step++) {
    stepTheIce(later, 1 / 60);
    if (step % BREATH === 0) yield;
  }
  return yield* planTheCalls(later, 'gold');
}

const STAGES = {
  slide(match) {
    judgeTheShot(match);
    match.plan = null;
    enter(match, 'rest');
  },
  rest(match) {
    if (match.clock < REST) return;
    const next = whoThrowsNext(match);
    if (next) enter(match, next === 'red' ? 'aim' : 'call');
    else finishTheEnd(match);
  },
  aim(match) {
    const calls = match.thinking && thinkOn(match);
    if (calls) match.offers = offerThreeCalls(calls);
  },
  call(match) {
    const calls = match.thinking && thinkOn(match);
    if (calls) Object.assign(match, { call: calls[0], aim: { ...calls[0].aim }, clock: 0 });
    if (match.call && match.clock > CALL) deliverForGold(match);
  },
};

function finishTheEnd(match) {
  match.endResults.push(resultOf(match));
  const { red, gold } = scoreOfEnds(match);
  match.notice = null;
  enter(match, match.end >= match.ends && red !== gold ? 'over' : 'count');
}

/** The stones go back; the hammer moves on and the lanes stay, a little faded. */
export function openTheNextEnd(match) {
  match.hammer = hammerAfter(match.hammer, match.endResults.at(-1));
  match.end++;
  Object.assign(match, { stones: [], stonesLeft: { red: STONES_EACH, gold: STONES_EACH }, thrown: null });
  fadeTheGlaze(match);
  enter(match, 'rest');
  match.notice = match.end > match.ends ? 'ALL LEVEL: ONE MORE END' : 'THE LANES STAY, A LITTLE FADED';
}

/** Moves the match on by one step of time. isSweeping is the player's own brush: gold's sweepers have a mind of their own. */
export function playOn(match, seconds, { isSweeping = false, onTock } = {}) {
  match.clock += seconds;
  if (!isSliding(match)) {
    match.sweeping = false;
    return STAGES[match.stage]?.(match);
  }
  if (match.stage !== 'slide') enter(match, 'slide');
  if (match.thinking) {
    const calls = thinkOn(match);
    if (calls) match.plan = calls[0];
  }
  match.sweeping = match.thrown?.team === 'gold' ? goldSweeps(match) : isSweeping;
  stepTheIce(match, slowNearTheTee(match, seconds), onTock);
}

/** Lets both skips think to the end at once: for a picture. */
export function thinkItOver(match) {
  do playOn(match, 0, { isSweeping: match.sweeping }); while (match.thinking);
}

/** ENTER: throws your stone at the marker's weight, hurries the gold skip, or opens the next end. True once the match is over. */
export function goAhead(match) {
  if (match.stage === 'aim') {
    const mark = markAt(match);
    Object.assign(match.aim, { stops: stopsAt(mark), threw: weightAt(Math.floor(mark)).label });
    releaseFromTheHack(match);
  }
  if (match.stage === 'call' && match.call) match.clock = CALL;
  if (match.stage === 'count') openTheNextEnd(match);
  return match.stage === 'over';
}
