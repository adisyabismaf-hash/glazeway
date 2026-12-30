// Plays the game in Chrome at real speed:  node dev/play-the-game.mjs <part> [folder for pictures]
// Parts:
//   ice      the ice, the stones and the glaze alone, in Node, with no browser
//   long     a long match of random throws on rink 1, 6 or 12:  long 0, long 5, long 11
//   rules    hammer, steal, blank end, extra end, the 48 calls, the rival's roads and readings, slow motion; in Node
//   match    a whole match, both skips playing their own calls, on one rink:  match 0
//   decent   a whole match of a decent player, 65 ms off in timing the bar, against gold:  decent 0 1  (rink, seed)
//   blind    1 and then ENTER without a look at the bar: how often that lands in the house
//   timing   a call shows its target only; real ENTER at six moments of the power bar throws six weights
//   sound    listens to what the game plays: rumble, scrub, tock, cheer, mute and silence
//   keys     real keys and clicks through every screen, a swept stone, and every source file loads
//   turns    real keys from your stone to the rival's call, its stone and back; a steal; the last end and an extra one
//   still    every staged moment stands still, pixel for pixel, from both cameras
//   random   45 seconds of random keys and clicks, once from every screen, once late in a match full of lanes and once from its start
//   panels   no panel or label over another or off the edge, at 1280x800 and at 384x240, still and while a stone is swept
//   camera   the drone keeps up with a moving stone, never leans more than 4 degrees and jumps only when the stone does
//   webgl    the message a browser without WebGL 2 gets
//   shots    takes the pictures of screenshots/ into the folder given, each still, within its HUD budget and small enough
//   cost     what a frame really costs in each tier and late in a match; run this one alone, and keys with little beside it
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { makeTheGlazeMap } from '../game/src/art/glaze-map-artefact.js';
import { releaseFromTheHack, stoneInHand } from '../game/src/delivery/release-from-the-hack.js';
import { markAt, NOTCHES, stopsAt, weightAt, WEIGHTS } from '../game/src/delivery/weight-names.js';
import { missOf } from '../game/src/calls/judge-the-shot.js';
import { randomFrom } from '../game/src/core/random-from-a-seed.js';
import { distanceToButton, isInTheHouse, LINES, SHEET, STONE } from '../game/src/ice/sheet-measurements.js';
import { SHOT_CALLS } from '../game/src/calls/forty-eight-shot-calls.js';
import { stageAMoment } from '../game/src/core/staged-moments.js';
import { goldsCall, takeTheCall } from '../game/src/hud/call-pill.js';
import { countTheEnd, resultOf, scoreOfEnds, tellTheEnd } from '../game/src/match/count-the-end.js';
import { goAhead, openTheNextEnd, playOn, thinkItOver } from '../game/src/match/match-of-eight-ends.js';
import { startNewMatch } from '../game/src/match/match-state.js';
import { whoThrowsNext } from '../game/src/match/turn-order-and-hammer.js';
import { planTheCalls } from '../game/src/rival/rival-chooses-a-call.js';
import { goldSweeps } from '../game/src/rival/rival-decides-to-sweep.js';
import { readTheSweeper } from '../game/src/rival/rival-reads-your-sweeping.js';
import { tellTheRoad } from '../game/src/rival/rival-rides-your-lane.js';
import { predictBothWays, predictPath } from '../game/src/stones/predicted-path.js';
import { collideStones } from '../game/src/stones/stone-collision-impulse.js';
import { isSliding, slideOn, stepTheIce, stoneToSweep } from '../game/src/stones/step-the-ice.js';
import { glazeAt } from '../game/src/sweep/glaze-grid-half-foot.js';
import { wait, withGame } from './chrome.mjs';

const RANDOM_SECONDS = 45;
const [part, pictures, seed = 1] = process.argv.slice(2);
if (pictures && !/^\d+$/.test(pictures)) mkdirSync(pictures, { recursive: true });
let failed = 0;
const say = (good, words) => { if (!good) failed++; console.log(`${good ? 'ok  ' : 'FAIL'} ${words}`); };
const percent = (share) => `${(share * 100).toFixed(1)}%`;

const sourceFolder = join(import.meta.dirname, '..', 'game', 'src');
const modules = readdirSync(sourceFolder, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
  .map((entry) => `/src/${relative(sourceFolder, join(entry.parentPath, entry.name)).replaceAll('\\', '/')}`);

/** Times count frames in the page and gives the milliseconds of each, shortest first. */
const frameTimes = (tab, count) => tab.evaluate(`new Promise((done) => {
  const times = [];
  let last = performance.now();
  const next = (now) => { times.push(now - last); last = now; times.length < ${count + 20} ? requestAnimationFrame(next) : done(times.slice(20).sort((a, b) => a - b)); };
  requestAnimationFrame(next);
})`);
const at = (times, share) => times[Math.floor(times.length * share)];

/** Waits in the page until the marker is just short of this mark on its way up, then presses real ENTER; it may still be a little late. */
async function throwAtTheMark(tab, mark) {
  await tab.evaluate(`Promise.all([import('/src/main.js'), import('/src/delivery/weight-names.js')]).then(([{ running: { game } }, { markAt }]) => new Promise((done) => {
    let last = 99;
    const look = () => { const now = markAt(game.match); if (last < now && now >= ${mark} - 0.2 && last < ${mark}) done(); else { last = now; requestAnimationFrame(look); } };
    look();
  }))`);
  await tab.tap('Enter');
}

async function playWithRealKeys(tab) {
  const steps = [
    ['ArrowDown', 'title'], ['Enter', 'help'], ['Escape', 'title'], ['KeyH', 'help'], ['Enter', 'title'],
    ['Enter', 'rinks'], ['Escape', 'title'], ['Space', 'rinks'], ['ArrowRight', 'rinks'], ['ArrowDown', 'rinks'],
    ['ArrowLeft', 'rinks'], ['ArrowUp', 'rinks'], ['Enter', 'match'], ['Escape', 'pause'], ['Escape', 'match'],
    ['KeyP', 'pause'], ['ArrowDown', 'pause'], ['Enter', 'match'], ['KeyP', 'pause'], ['ArrowUp', 'pause'], ['Enter', 'title'],
  ];
  for (const [code, expected] of steps) {
    await tab.tap(code);
    const screen = await tab.screen();
    say(screen === expected, `${code} leads to ${expected}${screen === expected ? '' : `, but the game shows ${screen}`}`);
  }
  await tab.clickOn('PLAY');
  say(await tab.screen() === 'rinks', 'a click on PLAY leads to rinks');
  await tab.clickOn('RIVERBEND');
  say(await tab.screen() === 'match', 'a click on RIVERBEND leads to match');

  for (const view of ['drone', 'judge']) {
    await tab.tap('KeyC');
    say(await tab.running('game.view') === view, `C changes the camera to ${view}`);
  }

  for (const [code, what, wanted] of [['ArrowUp', 'aim.notch', 5], ['ArrowDown', 'aim.notch', 4], ['KeyT', 'aim.turn', -1], ['KeyT', 'aim.turn', 1]]) {
    await tab.tap(code);
    say(await tab.running(`game.match.${what}`) === wanted, `${code} sets ${what} to ${wanted}`);
  }
  await tab.tap('ArrowLeft', 700);
  const broom = await tab.running('game.match.aim.broom');
  say(broom < -1.5 && broom > -3.2, `holding LEFT for 0.7 s moves the broom to ${broom.toFixed(2)} ft`);
  await tab.tap('Digit9');
  await throwAtTheMark(tab, 3.9);
  say(await tab.running('game.match.stones.length') === 1 && await tab.running('game.match.stonesLeft.red') === 7, 'ENTER throws the first red stone');

  const laneFeet = () => tab.running('game.match.glaze.lanes.at(-1)?.path.length').then((cells) => (cells ?? 0) / 2);
  const rest = async () => {
    const start = Date.now();
    while (await tab.running('game.match.stones.some((stone) => stone.live)') && Date.now() - start < 20000) await wait(60);
    return ((Date.now() - start) / 1000).toFixed(1);
  };
  await tab.keyDown('Space');
  await wait(600);
  const sweeping = await tab.running('game.match.sweeping');
  const laid = await laneFeet();
  await tab.keyUp('Space');
  await wait(100);
  const atRelease = await laneFeet();
  await wait(400);
  say(sweeping && laid > 4, `holding SPACE for 0.6 s sweeps and lays ${laid} ft of lane`);
  say(await laneFeet() === atRelease && !await tab.running('game.match.sweeping'), `letting SPACE go ends the lane at ${atRelease} ft`);
  const seconds = await rest();
  const [thrown] = await tab.running('game.match.stones');
  say(thrown && Math.hypot(thrown.x, thrown.y) < 6.4, `the draw comes to rest in the house, x ${thrown?.x.toFixed(2)} y ${thrown?.y.toFixed(2)}, ${seconds} s later`);

  await untilTheStage(tab, 'aim');
  const lies = await tab.running('game.match.stones.map(({ team }) => team).join(" ")');
  say(await tab.running('game.match.stonesLeft.gold') === 7, `gold throws by itself, and it is your turn again: ${lies}`);
  /** On a clean sheet, on the other side of it. */
  await tab.evaluate(`import('/src/main.js').then(({ running: { game } }) => { game.match.stones = []; game.match.aim.broom = 0; })`);
  await tab.tap('KeyT');
  await tab.tap('ArrowRight', 1300);
  await throwAtTheMark(tab, 1.5);
  say(await tab.running('game.match.thrown.team') === 'red', 'the next stone thrown is yours again');
  const live = (what) => tab.running(`game.match.stones.find((stone) => stone.live)?.${what}`);
  while (await live('x') < -40) await wait(10);
  await tab.keyDown('Space');
  await wait(80);
  const promised = await tab.running('game.match.ahead.sweep.at(-1)');
  await rest();
  await tab.keyUp('Space');
  const [asThrown, swept] = [await tab.running('game.match.thrown.asThrown.at(-1)'), await tab.running('game.match.thrown')];
  say(!swept.touched && swept.x > asThrown.x + 1.5, `real SPACE from 40 ft out: thrown to stop at x ${asThrown.x.toFixed(2)}, swept to x ${swept.x.toFixed(2)}`);
  say(Math.hypot(swept.x - promised.x, swept.y - promised.y) < 0.35, `and it stops ${Math.hypot(swept.x - promised.x, swept.y - promised.y).toFixed(2)} ft from the end of the SWEEP line it was shown`);

  const times = await frameTimes(tab, 240);
  say(at(times, 0.5) < 20, `${(1000 / at(times, 0.5)).toFixed(0)} frames a second at the display's own limit`);
  const broken = await tab.evaluate(`Promise.all(${JSON.stringify(modules)}.map((path) => import(path).then(() => null, (error) => path + ': ' + error.message))).then((all) => all.filter(Boolean))`);
  say(broken.length === 0, `${modules.length - broken.length} of ${modules.length} source files load ${broken.join('; ')}`);
}

async function untilTheStage(tab, stage, most = 60) {
  const start = Date.now();
  while (await tab.running('game.match.stage') !== stage && Date.now() - start < most * 1000) await wait(50);
  return (Date.now() - start) / 1000;
}

/** Sets something in the running match. */
const change = (tab, how) => tab.evaluate(`import('/src/main.js').then(({ running: { game: { match } } }) => { ${how} })`);

async function takeTurnsWithRealKeys(tab) {
  for (const code of WAYS.match) await tab.tap(code);
  const offers = () => tab.running('game.match.offers.map(({ name }) => name)');
  for (let i = 0; i < 60 && !(await offers()).length; i++) await wait(50);
  const three = await offers();
  await tab.tap('Digit2');
  say(three.length >= 2 && await tab.running('game.match.call.name') === three[1], `your skip offers ${three.join(', ')}; 2 takes ${three[1]}`);
  await tab.tap('Enter');
  await wait(1500);
  const plan = await tab.running('game.match.plan?.name');
  say(Boolean(plan) && (await tab.hud()).panels.includes('gold skip calls'), `while your stone slides the pill says GOLD SKIP CALLS NEXT ${plan}`);
  await untilTheStage(tab, 'call');
  for (let i = 0; i < 80 && !await tab.running('game.match.call'); i++) await wait(25);
  const called = await tab.running('game.match.call.name');
  say(Boolean(called) && (await tab.hud()).panels.includes('gold skip calls'), `then GOLD SKIP CALLS ${called}`);
  for (const code of ['ArrowUp', 'KeyT', 'Digit1', 'ArrowLeft']) await tab.tap(code);
  say(await tab.running('game.match.call?.name') === called, 'and your keys cannot change it');
  await untilTheStage(tab, 'slide');
  await tab.keyDown('Space');
  await wait(400);
  const early = await tab.running('game.match.sweeping');
  await tab.keyUp('Space');
  say(await tab.running('game.match.thrown.team') === 'gold' && !early, 'gold throws; your SPACE does not sweep its stone');
  let [swept, slow] = [false, false];
  const watchTheStone = async () => {
    while (await tab.running('game.match.stage') === 'slide') {
      swept ||= await tab.running('game.match.sweeping');
      slow ||= await tab.running('game.match.isSlow');
      await wait(30);
    }
  };
  await watchTheStone();
  /** A stone thrown just right needs no brushes, so a few more of gold's are watched. */
  let watched = 1;
  for (; !(swept && slow) && watched < 6; watched++) {
    await untilTheStage(tab, 'aim');
    await tab.tap('Enter');
    await untilTheStage(tab, 'call');
    await untilTheStage(tab, 'slide');
    await watchTheStone();
  }
  say(swept, `gold sweeps its stone ${watched} itself and lays black ice: ${await tab.running('game.match.glaze.lanes.filter(({ team }) => team === "gold").length')} lane`);
  say(slow, 'slow motion comes on near the tee');
  await untilTheStage(tab, 'aim');
  say(await tab.running('game.match.aim.stops === undefined'), `your own aim is back, and the notice says: ${await tab.running('game.match.notice')}`);

  /** Two gold stones by the button, red with the hammer, and red's last stone thrown away. */
  await change(tab, `Object.assign(match, { end: 8, hammer: 'red', stonesLeft: { red: 1, gold: 0 }, offers: [], call: null, thinking: null,
    endResults: [2, 0, 2, 0, 2, 1, 1].map((points, i) => ({ team: points ? (i % 4 === 0 || i === 6 ? 'gold' : 'red') : null, points })),
    stones: [[0.4, 0.3], [-1.2, -0.9]].map(([x, y]) => ({ team: 'gold', x, y, vx: 0, vy: 0, turn: 1, angle: 0 })) });
    Object.assign(match.aim, { broom: 6, turn: 1 });`);
  await throwAtTheMark(tab, 11.5);
  await wait(300);
  while (!['count', 'over'].includes(await tab.running('game.match.stage'))) await wait(50);
  const result = await tab.running('game.match.endResults.at(-1)');
  await wait(100);
  say(result.team === 'gold' && result.points === 2 && result.stole && await tab.running('game.match.stage') === 'over' && (await tab.hud()).panels.includes('counts 2'), 'gold steals 2 in end 8, the stones that count are numbered, and the match is over');
  await tab.tap('Enter');
  const told = (await tab.hud()).panels;
  say(await tab.screen() === 'loss' && ['TURNING POINT', 'NEXT TIME', 'line score', 'hammer stats', 'RETRY'].every((name) => told.includes(name)), `ENTER shows the loss: ${told.filter((name) => /[A-Z]/.test(name)).join(', ')}`);
  await tab.tap('Enter');
  say(await tab.screen() === 'match' && await tab.running('game.match.endResults.length') === 0, 'RETRY starts the match again on the same rink');
  for (const [keys, screen] of [[['ArrowRight', 'Enter'], 'rinks'], [['Escape'], 'title'], [['Space'], 'match']]) {
    await tab.startAgain();
    await goThere(tab, WAYS.win);
    for (const code of keys) await tab.tap(code);
    say(await tab.screen() === screen, `from the win ${keys.join(', ')} leads to ${screen}`);
  }
  await tab.startAgain();
  await goThere(tab, WAYS.win);
  await tab.clickOn('PLAY AGAIN');
  say(await tab.screen() === 'match', 'a click on PLAY AGAIN leads to match');
  await tab.tap('Escape');
  await tab.tap('ArrowUp');
  await tab.tap('Enter');
  await tab.tap('Enter');

  for (const code of ['Enter']) await tab.tap(code);
  await change(tab, `Object.assign(match, { end: 8, hammer: 'red', stonesLeft: { red: 1, gold: 0 }, stage: 'rest', clock: 2, stones: [], endResults: Array.from({ length: 7 }, () => ({ team: null, points: 0 })) }); Object.assign(match.aim, { notch: 11, broom: 6 }); Object.assign(match.redAim, { notch: 11, broom: 6 });`);
  await untilTheStage(tab, 'aim');
  await throwAtTheMark(tab, 11.5);
  await untilTheStage(tab, 'count');
  await wait(100);
  await tab.tap('Enter');
  say(await tab.running('game.match.end') === 9 && await tab.running('game.match.hammer') === 'red', 'level after 8: ENTER opens the EXTRA END, and after a blank end red still has the hammer');
}

/** Your skip's call shows a target and no more; the moment of a real ENTER sets the weight, early is light and late is heavy. */
async function timeTheBar(tab) {
  const stops = [];
  for (const [mark, what] of [[1.5, 'GUARD'], [3.6, 'DRAW'], [4.5, 'DRAW'], [5.4, 'DRAW'], [7.5, 'TAKE-OUT'], [10.5, 'PEEL']]) {
    await tab.startAgain();
    for (const code of WAYS.match) await tab.tap(code);
    for (let i = 0; i < 80 && !await tab.running('game.match.offers.length'); i++) await wait(50);
    const [before, call] = [await tab.running('game.match.aim.notch'), await tab.running('game.match.offers[0].aim')];
    await tab.tap('Digit1');
    const aim = await tab.running('game.match.aim');
    if (!stops.length) say(aim.notch === before && aim.stops === undefined && aim.broom === call.broom && aim.turn === call.turn, `1 sets the broom to ${aim.broom.toFixed(2)} and the turn, and leaves the weight alone (mark ${before}, the call wants ${weightAt(call.notch).label})`);
    await throwAtTheMark(tab, mark);
    const thrown = await tab.running('game.match.aim');
    stops.push(thrown.stops);
    await wait(150);
    if (pictures) writeFileSync(join(pictures, `thrown-at-${mark}.png`), await tab.picture());
    say(Math.abs(thrown.stops - stopsAt(mark)) < Math.max(...[-0.5, 0.5].map((off) => Math.abs(stopsAt(mark + off) - stopsAt(mark)))) + 0.01, `ENTER at mark ${mark}: ${thrown.threw} WEIGHT, to stop at ${thrown.stops.toFixed(1)} ft and not ${stopsAt(mark).toFixed(1)}`);
  }
  say(stops.every((feet, i) => !i || feet > stops[i - 1]), `the later, the heavier: ${stops.map((feet) => feet.toFixed(1)).join(', ')}`);
  await tab.startAgain();
  for (const code of WAYS.match) await tab.tap(code);
  const seen = [];
  for (let i = 0; i < 40; i++) { seen.push(markAt(await tab.running('game.match'))); await wait(35); }
  say(Math.min(...seen) < 2 && Math.max(...seen) > NOTCHES - 2, `the marker runs over the whole bar: ${Math.min(...seen).toFixed(1)} to ${Math.max(...seen).toFixed(1)} of ${NOTCHES}`);
}

/** A tap on everything that goes to the loudspeakers, put in place before the game makes its first sound. */
const TAP_THE_SOUND = `(() => {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...more) {
    if (to instanceof AudioDestinationNode) { window.heard = this.context.createAnalyser(); Object.assign(window.heard, { fftSize: 8192, smoothingTimeConstant: 0 }); connect.call(this, window.heard); }
    return connect.call(this, to, ...more);
  };
  window.listen = (ms) => new Promise((done) => {
    const [wave, notes, until] = [new Float32Array(8192), new Float32Array(4096), performance.now() + ms];
    let [loud, peak, looks] = [0, 0, 0];
    const bands = { low: 0, high: 0 };
    let [sum, weighed] = [0, 0];
    const look = () => {
      heard.getFloatTimeDomainData(wave);
      loud += Math.sqrt(wave.reduce((all, one) => all + one * one, 0) / wave.length);
      peak = Math.max(peak, ...wave.map(Math.abs));
      heard.getFloatFrequencyData(notes);
      notes.forEach((level, i) => { const [hz, power] = [i * heard.context.sampleRate / 8192, 10 ** (level / 10)]; bands[hz < 700 ? 'low' : 'high'] += power; sum += power; weighed += power * hz; });
      looks++;
      performance.now() < until ? setTimeout(look, 25) : done({ loud: loud / looks, peak, high: bands.high / (sum || 1), centre: weighed / (sum || 1) });
    };
    look();
  });
})()`;

async function listenToTheGame(tab) {
  await tab.evaluate(TAP_THE_SOUND);
  say(await tab.evaluate('window.heard === undefined'), 'no sound is made before the first key');
  for (const code of WAYS.match) await tab.tap(code);
  const listen = (ms) => tab.evaluate(`listen(${ms})`);
  const tell = ({ loud, peak, high, centre }) => `loudness ${loud.toFixed(4)}, peak ${peak.toFixed(2)}, ${percent(high)} above 700 Hz, middle ${centre.toFixed(0)} Hz`;
  await wait(500);
  const quiet = await listen(300);
  say(quiet.loud < 0.002, `a rink where nothing moves is still: ${tell(quiet)}`);
  const put = (stones) => change(tab, `Object.assign(match, { stage: 'slide', clock: 0, thinking: null, notice: null, thrown: null, stones: ${JSON.stringify(stones)} });`);
  const sliding = (vx, more = {}) => ({ team: 'red', x: -90, y: 0, vx, vy: 0, turn: 1, angle: 0, ...more });
  await put([sliding(8)]);
  await wait(450);
  const fast = await listen(300);
  await put([sliding(2)]);
  await wait(450);
  const slow = await listen(300);
  say(fast.loud > 0.01 && slow.loud > 0.003 && fast.centre > slow.centre * 1.2, `a stone rumbles at 8 ft/s: ${tell(fast)}; lower and softer at 2 ft/s: ${tell(slow)}`);
  await put([sliding(5, { live: true })]);
  await change(tab, 'match.thrown = match.stones[0];');
  await wait(450);
  const alone = await listen(300);
  await tab.keyDown('Space');
  await wait(250);
  const scrubbed = await listen(400);
  await tab.keyUp('Space');
  await wait(350);
  const after = await listen(300);
  say(scrubbed.high > alone.high * 2 && after.high < scrubbed.high / 2, `real SPACE scrubs: ${tell(scrubbed)}; before it ${percent(alone.high)} above 700 Hz, after it ${percent(after.high)}`);
  await put([sliding(8, { x: -6 }), { ...sliding(0), team: 'gold', x: -1 }]);
  const hit = await listen(500);
  say(hit.peak > fast.peak * 1.5, `stone on stone tocks: ${tell(hit)}`);
  await wait(600);
  await change(tab, `Object.assign(match, { stage: 'count', stones: [], endResults: [...match.endResults, { team: 'red', points: 2 }] });`);
  await wait(300);
  const cheered = await listen(700);
  say(cheered.loud > 0.01, `the crowd cheers when red scores: ${tell(cheered)}`);
  await tab.tap('KeyM');
  await wait(250);
  const muted = await listen(300);
  await tab.tap('KeyM');
  await wait(150);
  const again = await listen(300);
  say(muted.loud < 0.0005 && again.loud > 0.003, `M mutes it: ${tell(muted)}; M again brings it back: ${tell(again)}`);
  await put([sliding(8)]);
  await wait(200);
  await tab.tap('Escape');
  await wait(500);
  const paused = await listen(300);
  say(paused.loud < 0.02 && await tab.screen() === 'pause', `the rumble stops with the match on PAUSE: ${tell(paused)}`);
}

/** Presses 1 on ends in every state of play and then ENTER at a random moment. */
function throwBlind() {
  const random = randomFrom(5);
  let [inTheHouse, made, all] = [0, 0, 0];
  for (let rink = 0; rink < 6; rink++) {
    for (let k = 0; k < 10; k++, all++) {
      const match = Object.assign(startNewMatch(rink), { end: 1 + k, stonesLeft: { red: 8 - (k % 8), gold: 8 - (k % 8) } });
      while (match.stage !== 'aim' || match.thinking) playOn(match, 1 / 120);
      takeTheCall(match, 'Digit1');
      for (let steps = Math.floor(random() * 400); steps > 0; steps--) playOn(match, 1 / 120);
      goAhead(match);
      const { thrown } = match;
      while (match.stage !== 'rest') playOn(match, 1 / 120);
      inTheHouse += match.stones.includes(thrown) && isInTheHouse(thrown);
      made += match.notice?.endsWith('MADE') ?? false;
    }
  }
  say(inTheHouse < all * 0.35 && made < all * 0.25, `1 and then ENTER without a look at the bar, ${all} times: ${inTheHouse} stones in the house, ${made} calls made`);
}

/**
 * A decent player: takes the first call, waits for the marker on its way up and presses ENTER for the middle of the weight
 * that was called, off by a normal 65 ms and now and then by three times that; sweeps with an eye that looks three times a second.
 */
function playADecentMatch(rink) {
  const random = randomFrom(seed * 131 + rink + 1);
  const off = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random()) * 0.065 * (random() < 0.06 ? 3 : 1);
  const match = startNewMatch(rink);
  const [made, thrown] = [{ red: 0, gold: 0 }, { red: 0, gold: 0 }];
  let [last, press, isSweeping, looks] = ['', null, false, 0];
  while (match.stage !== 'over') {
    const isMine = match.stage === 'slide' && match.thrown?.team === 'red' && isSliding(match);
    if (!isMine) [isSweeping, looks] = [false, 0.3];
    else if (match.clock >= looks) {
      looks = match.clock + 0.35;
      const stone = stoneToSweep(match);
      const ways = stone && predictBothWays(match, stone);
      isSweeping = Boolean(ways) && missOf(match.call, ways.sweep) < missOf(match.call, ways.curl) - 0.4;
    }
    playOn(match, 1 / 120, { isSweeping });
    if (last === 'slide' && match.stage === 'rest') { thrown[match.thrown.team]++; made[match.thrown.team] += match.notice?.endsWith('MADE') ?? false; }
    last = isSliding(match) ? 'slide' : match.stage;
    if (match.stage === 'count') goAhead(match);
    if (match.stage !== 'aim' || match.thinking || !match.offers.length) continue;
    if (!match.call) { takeTheCall(match, 'Digit1'); press = null; }
    const want = match.call.aim.notch + 0.5;
    if (press === null && match.clock > 1 && markAt(match) < want && markAt({ clock: match.clock + 1 / 120 }) >= want) {
      /** One time round to get the beat, and then on it. */
      let round = match.clock + 0.5;
      while (markAt({ clock: round }) >= want || markAt({ clock: round + 1 / 120 }) < want) round += 1 / 120;
      press = round + off();
    }
    if (press !== null && match.clock >= press) goAhead(match);
  }
  const { red, gold } = scoreOfEnds(match);
  say(red !== gold, `rink ${rink + 1}, seed ${seed}: ${red} – ${gold} after ${match.endResults.length} ends: ${match.endResults.map((end) => tellTheEnd(end).toLowerCase()).join(', ')}; you made ${made.red} of ${thrown.red} calls, gold ${made.gold} of ${thrown.gold}`);
}

async function standStill(tab) {
  for (const moment of ['house-of-sixteen', 'golds-hammer', 'gold-steals', 'your-three-calls', 'long-glide', 'riding-an-old-lane']) {
    for (const view of ['judge', 'drone']) {
      await tab.startAgain(`?moment=${moment}&view=${view}&still`);
      await wait(500);
      const first = await tab.picture();
      await wait(600);
      const same = first.equals(await tab.picture());
      const { overlaps, offTheEdge, tooMuch } = await tab.hud();
      say(same && !overlaps.length && !offTheEdge.length && !tooMuch.length, `${moment} from the ${view}: ${same ? 'not a pixel moves' : 'IT MOVES'}, lean ${(Math.abs(await tab.running('rink.cameras.drone.roll')) * 180 / Math.PI).toFixed(2)} degrees`);
      if (pictures) writeFileSync(join(pictures, `still-${moment}-${view}.png`), first);
    }
  }
  await tab.tap('KeyC');
  say(!await tab.running('game.still'), 'a key lets the picture go on');
}

/** The last of a long match of random throws, won by this team in end 8 on a lane of end 5; real ENTER then leads to its screen. */
const endTheMatch = (winner) => async (tab) => {
  await jumpLateIntoAMatch(tab);
  await change(tab, `Object.assign(match, { stage: 'over', end: 8, clock: 0, thinking: null, notice: null, stonesLeft: { red: 0, gold: 0 },
    endResults: [2, 0, 2, 0, 1, 1, 1, 2].map((points, i) => ({ team: !points ? null : i === 7 ? '${winner}' : i % 4 ? 'gold' : 'red', points, stole: i === 7, hammer: i % 2 ? 'red' : 'gold', lane: match.glaze.lanes.findLast(({ end, path }) => end === 5 && path.at(-1).x > -8) ?? null })) });`);
  await wait(100);
  await tab.tap('Enter');
};
/** The keys that lead from the title to each screen. */
const WAYS = { title: [], help: ['KeyH'], rinks: ['Enter'], match: ['Enter', 'Enter'], pause: ['Enter', 'Enter', 'Escape'], win: ['Enter', 'Enter', endTheMatch('red')], loss: ['Enter', 'Enter', endTheMatch('gold')] };
async function goThere(tab, way) {
  for (const step of way) await (typeof step === 'string' ? tab.tap(step) : step(tab));
}

/** Presses and lets go of these keys at random for some seconds, a click here and there, and looks after each one. */
async function pressAtRandom(tab, { codes, seconds, longest, clicks = 0 }, look) {
  const down = new Set();
  let events = 0;
  for (const until = Date.now() + seconds * 1000; Date.now() < until; events++) {
    const code = codes[Math.floor(Math.random() * codes.length)];
    if (Math.random() < clicks) await tab.click(Math.random() * 1280, Math.random() * 800);
    else if (down.delete(code)) await tab.keyUp(code);
    else { down.add(code); await tab.keyDown(code); }
    await wait(15 + Math.random() * longest);
    await look();
  }
  for (const code of down) await tab.keyUp(code);
  return events;
}

const areTheStonesSound = (tab) => tab.running('game.match.stones.every(({ x, y, vx, vy }) => Number.isFinite(x + y + vx + vy))');

async function playWithRandomKeys(tab) {
  const codes = ['Space', 'Enter', 'Escape', 'Digit1', 'Digit2', 'Digit3', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyC', 'KeyH', 'KeyP', 'KeyQ', 'KeyT', 'Enter'];
  const seen = {};
  let events = 0;
  for (const [start, way] of Object.entries(WAYS)) {
    await tab.startAgain();
    await goThere(tab, way);
    seen[await tab.screen()] ??= 0;
    events += await pressAtRandom(tab, { codes, seconds: RANDOM_SECONDS / Object.keys(WAYS).length, longest: 60, clicks: 0.12 }, async () => {
      const screen = await tab.screen();
      seen[screen] = (seen[screen] ?? 0) + 1;
      const { overlaps, offTheEdge } = await tab.hud();
      if (overlaps.length || offTheEdge.length) say(false, `on ${screen}, starting at ${start}: ${[...overlaps, ...offTheEdge].join(', ')}`);
      if (!await areTheStonesSound(tab)) say(false, 'a stone is nowhere');
    });
  }
  say(Object.keys(seen).length >= 5, `${events} random events in ${RANDOM_SECONDS} s, starting from each screen in turn: ${Object.entries(seen).map(([screen, times]) => `${screen} ${times}`).join(', ')}`);
}

/** Puts a long match of random throws in the place of the one on screen, and says how many lanes it left. */
const jumpLateIntoAMatch = (tab) => tab.evaluate(`import('/src/main.js').then(async ({ running: { game } }) => (game.match = await (${playALongMatch})("/src", 2, () => {}, 7)).glaze.lanes.length)`);

async function playLateInAMatch(tab) {
  const before = await jumpLateIntoAMatch(tab);
  const codes = ['Space', 'Space', 'Enter', 'Enter', 'Digit1', 'Digit2', 'Digit3', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyC', 'KeyT'];
  const [{ frames, bad, most }, events] = await Promise.all([
    watchTheWords(tab, [], RANDOM_SECONDS),
    pressAtRandom(tab, { codes, seconds: RANDOM_SECONDS, longest: 300 }, async () => { if (!await areTheStonesSound(tab)) say(false, 'a stone is nowhere'); }),
  ]);
  const after = await tab.running('game.match.glaze.lanes.length');
  say(frames > 600 && after > before, `${events} random events from end 7 of a match with ${before} lanes laid ${after - before} more`);
  say(!bad.length, `${frames} frames of it, bad ones ${bad.slice(0, 3).join('; ') || 0}, HUD at most ${percent(most.all)}, centre ${percent(most.centre)}`);
}

/** The first ends of a match by random keys alone, never leaving the ice. */
async function playFromTheStart(tab) {
  for (const code of WAYS.match) await tab.tap(code);
  const codes = ['Space', 'Enter', 'Enter', 'Digit1', 'Digit2', 'Digit3', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyT', 'KeyC'];
  const [{ frames, bad, most }, events] = await Promise.all([
    watchTheWords(tab, [], RANDOM_SECONDS),
    pressAtRandom(tab, { codes, seconds: RANDOM_SECONDS, longest: 200 }, async () => { if (!await areTheStonesSound(tab)) say(false, 'a stone is nowhere'); }),
  ]);
  const left = await tab.running('game.match.stonesLeft');
  say(left.red < 8 && left.gold < 8, `${events} random events from the first stone on: red has ${left.red} left, gold ${left.gold}`);
  say(!bad.length, `${frames} frames of it, bad ones ${bad.slice(0, 3).join('; ') || 0}, HUD at most ${percent(most.all)}, centre ${percent(most.centre)}`);
}

async function checkPanels({ width, height, lane }) {
  await withGame({ width, height, lane }, async (tab) => {
    const check = async (name, screen) => {
      const report = await tab.hud();
      const arrived = await tab.screen() === screen && report.panels.length > 0;
      const inBudget = screen !== 'match' || report.tooMuch.length === 0;
      say(arrived && !report.overlaps.length && !report.offTheEdge.length && inBudget,
        `${width}x${height} ${name}: ${report.panels.length} panels, overlaps ${report.overlaps.join(', ') || 0}, off the edge ${report.offTheEdge.join(', ') || 0}`
        + (screen === 'match' ? `, HUD ${percent(report.all)}, solid ${percent(report.solid)}, centre ${percent(report.centre)}` : ''));
      if (pictures) writeFileSync(join(pictures, `${name}-${width}x${height}.png`), await tab.picture());
    };
    for (const [name, codes] of Object.entries(WAYS)) {
      await tab.startAgain();
      await goThere(tab, codes);
      await check(name, name);
    }
    for (const thrown of [false, true]) {
      await tab.startAgain('?moment=house-of-sixteen');
      if (!thrown) await tab.startAgain('?moment=your-three-calls');
      await wait(thrown ? 200 : 2500);
      await tab.evaluate(`import('/src/main.js').then(({ running: { game } }) => { game.match.notice = 'FREE GUARD: STONES PUT BACK'; })`);
      await wait(100);
      await check(`notice-while-${thrown ? 'sliding' : 'aiming'}`, 'match');
    }
    for (const moment of ['golds-hammer', 'gold-steals', 'your-three-calls']) {
      for (const view of ['judge', 'drone']) {
        await tab.startAgain(`?moment=${moment}&view=${view}&still`);
        await check(`${moment}-from-the-${view}`, 'match');
      }
    }
    await tab.startAgain('?moment=golds-hammer&view=drone&still');
    const covered = [];
    for (let broom = -6.8; broom <= 6.8; broom += 1.7) {
      await change(tab, `match.aim.broom = ${broom};`);
      await wait(80);
      if (await tab.evaluate(`(${coversTheSkip})()`)) covered.push(broom.toFixed(1));
    }
    say(!covered.length, `${width}x${height} from the drone the call pill leaves the gold skip in sight wherever the broom is; covered at ${covered.join(', ') || 'none'}`);
    /** Every name gold can call, in its longest pill, beside what gold has read. */
    const touching = await tab.evaluate(`Promise.all(['hud/call-pill', 'rival/rival-reads-your-sweeping', 'hud/hud-budget'].map((file) => import('/src/' + file + '.js'))).then(([{ drawCallPill }, { drawRivalReadsYou }, { startHudFrame, hudReport }]) => {
      const view = { ctx: document.getElementById('hud').getContext('2d'), width: 1280, height: 800 };
      return ['judge', 'drone'].flatMap((camera) => ${JSON.stringify(SHOT_CALLS.map(({ name }) => name))}.filter((name) => {
        const plan = { name, weight: 'TAKE-OUT', aim: { turn: -1 }, road: { lane: { team: 'red' } }, reads: { side: 'MIDDLE', times: 4, of: 4 } };
        const game = { view: camera, match: { stage: 'slide', plan, stones: [{ vx: 1, vy: 0 }], stonesLeft: { red: 0, gold: 1 }, thrown: { team: 'red' } } };
        startHudFrame(view);
        drawCallPill(view, game);
        drawRivalReadsYou(view, game);
        const { panels, overlaps, offTheEdge } = hudReport();
        return panels.length !== 3 || overlaps.length || offTheEdge.length;
      }));
    })`);
    say(!touching.length, `${width}x${height} each of the ${SHOT_CALLS.length} names fits in the call pill beside what gold has read: ${touching.join(', ') || 'none touches'}`);
    for (const view of ['judge', 'drone']) {
      await tab.startAgain(`?moment=house-of-sixteen&view=${view}`);
      await tab.keyDown('Space');
      await wait(500);
      await check(`end-7-from-the-${view}`, 'match');
      await tab.keyUp('Space');
    }
    /** On an old lane sweeping adds under a foot from here: the two ends are one place, and carry one name. */
    for (const [view, words] of [['judge', ['brush trail', 'end 4 lane', 'end 4 lane 2', 'sweep line']], ['drone', ['brush trail', 'end 4 lane', 'sweep line']]]) {
      await tab.startAgain(`?moment=riding-an-old-lane&view=${view}`);
      await tab.keyDown('Space');
      const { frames, bad, most, seldom } = await watchTheWords(tab, words);
      await tab.keyUp('Space');
      say(frames > 100 && !bad.length && !seldom.length, `${width}x${height} a swept stone to its rest from the ${view}: ${frames} frames, bad ones ${bad.slice(0, 3).join('; ') || 0}, HUD at most ${percent(most.all)}, centre ${percent(most.centre)}, missing in most frames: ${seldom.join(', ') || 0}`);
    }
    say(tab.complaints.length === 0, `${width}x${height} console errors and outside requests: ${tab.complaints.join(' | ') || 0}`);
  });
}

/** Runs in the page: does the call pill lie over the gold skip, from the ice up to the top of the hat? */
async function coversTheSkip() {
  const [{ running: { game, rink } }, { hudReport }, { whereTheSkipStands }] = await Promise.all(['main.js', 'hud/hud-budget.js', 'rival/rival-skip-sets-the-broom.js'].map((file) => import(`/src/${file}`)));
  const [pill, skip] = [hudReport().boxes['gold skip calls'], whereTheSkipStands(game.match)];
  if (!pill || !skip) return false;
  const spots = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [0, 4.6].map((up) => rink.spotOf({ x: skip.body.x + a, y: skip.body.y + b, up })))).filter(Boolean);
  const [left, right, top, bottom] = [Math.min(...spots.map(({ x }) => x)), Math.max(...spots.map(({ x }) => x)), Math.min(...spots.map(({ y }) => y)), Math.max(...spots.map(({ y }) => y))];
  return right > pill.x && left < pill.x + pill.width && bottom > pill.y && top < pill.y + pill.height;
}

/** Reads the HUD report of every frame until the live stone has stopped, or for some seconds, in the page itself so that no frame is missed. */
const watchTheWords = (tab, words, seconds = 0) => tab.evaluate(`Promise.all([import('/src/main.js'), import('/src/hud/hud-budget.js')]).then(([{ running: { game } }, { hudReport }]) => new Promise((done) => {
  const words = ${JSON.stringify(words)};
  const shown = words.map(() => 0);
  const seen = { frames: 0, bad: [], most: { all: 0, centre: 0 } };
  const until = performance.now() + ${seconds * 1000};
  const look = () => {
    const { panels, overlaps, offTheEdge, tooMuch, all, centre } = hudReport();
    seen.frames++;
    if (overlaps.length + offTheEdge.length + tooMuch.length) seen.bad.push([...overlaps, ...offTheEdge, ...tooMuch].join(', '));
    seen.most = { all: Math.max(seen.most.all, all), centre: Math.max(seen.most.centre, centre) };
    words.forEach((name, i) => { shown[i] += panels.includes(name); });
    if (${seconds} ? performance.now() < until : game.match.stones.some((stone) => stone.live)) requestAnimationFrame(look); else done({ ...seen, seldom: words.filter((name, i) => shown[i] < seen.frames / 2) });
  };
  requestAnimationFrame(look);
}))`);

async function watchTheDrone(tab) {
  const path = await tab.evaluate(`import('/src/main.js').then(({ running: { rink, game } }) => new Promise((done) => {
    const seen = [];
    const start = performance.now();
    const look = (now) => {
      const { camera, roll } = rink.cameras.drone;
      const stone = game.match.stones.find((one) => one.live);
      if (!stone) return done(seen);
      seen.push({ x: camera.position.x, y: camera.position.y, lens: camera.fov, roll, stone: stone.x, gap: now - start });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }))`);
  const lean = Math.max(...path.map(({ roll }) => Math.abs(roll))) * 180 / Math.PI;
  say(lean > 0.2 && lean <= 4.001, `the drone leans at most ${lean.toFixed(2)} degrees`);
  const steps = path.slice(1).map((spot, i) => ({ feet: Math.abs(spot.x - path[i].x), stone: Math.abs(spot.stone - path[i].stone) })).filter(({ stone }) => stone < 5);
  const furthest = Math.max(...steps.map(({ feet }) => feet));
  say(furthest < 1.5, `its longest step between two frames is ${furthest.toFixed(2)} feet`);
  const behind = path.map(({ x, stone }) => stone - x);
  say(Math.max(...behind) < 19 && Math.min(...behind) > 11, `it stays ${Math.min(...behind).toFixed(1)} to ${Math.max(...behind).toFixed(1)} feet behind the stone`);
  const lenses = path.map(({ lens }) => lens);
  say(Math.max(...lenses) - Math.min(...lenses) > 3, `it zooms in slowly, from ${Math.max(...lenses).toFixed(1)} to ${Math.min(...lenses).toFixed(1)} degrees of view`);
}

async function playWithoutWebGL2() {
  await withGame({ width: 1280, height: 800, lane: 4, chromeFlags: ['--disable-3d-apis'] }, async (tab) => {
    say(await tab.screen() === 'no-webgl2', 'the game notices that WebGL 2 is missing');
    const words = await tab.evaluate(`document.getElementById('no-webgl2')?.innerText ?? ''`);
    say(words.includes('WebGL 2') && words.includes('graphics acceleration'), `and says: ${words.replace(/\s+/g, ' ').slice(0, 90)}...`);
    if (pictures) writeFileSync(join(pictures, 'no-webgl2.png'), await tab.picture());
  });
}

/** Every frame from the moment your stone is let go with a full house, while the gold skip thinks two stones ahead. */
async function measureTheThinking(tab) {
  await tab.startAgain('?moment=your-three-calls');
  await wait(2500);
  await tab.tap('Enter');
  const times = await tab.evaluate(`import('/src/main.js').then(({ running: { game } }) => new Promise((done) => {
    const times = [];
    let last = performance.now();
    const next = (now) => { times.push(now - last); last = now; game.match.thinking || times.length < 20 ? requestAnimationFrame(next) : done(times.sort((a, b) => a - b)); };
    requestAnimationFrame(next);
  }))`);
  say(at(times, 0.5) < 16.7 && times.at(-1) < 40, `while gold thinks, ${times.length} frames: median ${at(times, 0.5).toFixed(1)} ms, p95 ${at(times, 0.95).toFixed(1)} ms, longest ${times.at(-1).toFixed(1)} ms`);
}

async function measureTheCost() {
  const chromeFlags = ['--disable-gpu-vsync', '--disable-frame-rate-limit'];
  await withGame({ width: 1280, height: 800, lane: 5, chromeFlags }, async (tab) => {
    const measure = async (view, tier, late) => {
      await tab.startAgain(`?moment=${late ? 'house-of-sixteen' : 'long-glide'}&view=${view}&tier=${tier}`);
      if (late) {
        await jumpLateIntoAMatch(tab);
        await change(tab, 'Object.assign(match.stonesLeft, { red: 2, gold: 1 });');
        await untilTheStage(tab, 'aim');
        await tab.tap('Enter');
      }
      await tab.keyDown('Space');
      await wait(700);
      const times = await frameTimes(tab, 300);
      const lanes = await tab.running('game.match.glaze.lanes.length');
      const swept = await tab.running('game.match.stones.some((stone) => stone.live && stone.lane)');
      await tab.keyUp('Space');
      const { width, height, calls, triangles } = await tab.running('painter.report()');
      say(at(times, 0.5) < 16.7 && lanes > 3 && swept, `${view} in ${tier}, ${width}x${height}, sweeping over ${lanes - 1} old lanes: median ${at(times, 0.5).toFixed(1)} ms, p95 ${at(times, 0.95).toFixed(1)} ms, ${calls} calls, ${triangles} triangles`);
    };
    for (const view of ['judge', 'drone']) for (const tier of ['high', 'medium', 'low']) await measure(view, tier);
    for (const view of ['judge', 'drone']) await measure(view, 'high', true);
    await measureTheThinking(tab);
  });
}

const NOTCH = Object.fromEntries(WEIGHTS.map(({ name }, i) => [name, i * 3 + 1]));
const lying = (team, x, y) => ({ team, x, y, vx: 0, vy: 0, turn: 1, angle: 0 });

/**
 * Throws one stone and lets the ice run until nothing moves, with the brushes on from x sweptFrom.
 * Returns the stone, the touches, the seconds it took, its path, and the two ways it had when the brushes came on.
 */
function throwOn(match, weight, broom, turn, sweptFrom = Infinity) {
  Object.assign(match.aim, { notch: NOTCH[weight], broom, turn });
  releaseFromTheHack(match);
  const stone = match.stones.at(-1);
  const [touches, path] = [[], []];
  let [seconds, ways] = [0, null];
  for (; isSliding(match) && seconds < 60; seconds += 1 / 120) {
    match.sweeping = stone.x >= sweptFrom;
    if (match.sweeping) ways ??= predictBothWays(match, stone);
    stepTheIce(match, 1 / 120, (touch) => touches.push(touch));
    path.push({ x: stone.x, y: stone.y });
  }
  return { stone, touches, seconds, path, ways, stays: match.stones.includes(stone) };
}

/** The broom that brings a stone of this weight and turn over a spot, with nothing in the way. */
function broomFor(match, weight, turn, x, y) {
  let [low, high] = [-7, 7];
  for (let tries = 0; tries < 30; tries++) {
    const broom = (low + high) / 2;
    const path = predictPath(match, stoneInHand({ ...match, aim: { notch: NOTCH[weight], broom, turn } }));
    const near = path.reduce((best, spot) => (Math.abs(spot.x - x) < Math.abs(best.x - x) ? spot : best));
    if (near.y < y) low = broom; else high = broom;
  }
  return (low + high) / 2;
}

function runTheIce() {
  for (let rinkIndex = 0; rinkIndex < 6; rinkIndex++) {
    const ends = [1, -1].map((turn) => throwOn(startNewMatch(rinkIndex), 'DRAW', 0, turn));
    const [right, left] = ends.map(({ stone }) => stone);
    say(ends.every(({ stone, stays }) => stays && isInTheHouse(stone)), `sheet ${rinkIndex + 1}: a mid-weight draw stops in the house, ${ends.map(({ stone }) => `x ${stone.x.toFixed(2)} y ${stone.y.toFixed(2)}`).join(' and ')}, after ${ends[0].seconds.toFixed(1)} s`);
    say(right.y > 1.5 && left.y < -1.5 && Math.abs(right.y + left.y) < 1e-6, `sheet ${rinkIndex + 1}: in-turn curls ${right.y.toFixed(2)} ft, out-turn ${left.y.toFixed(2)} ft`);
  }
  for (const turn of [1, -1]) {
    const match = startNewMatch(0);
    const { stone } = throwOn(match, 'DRAW', broomFor(match, 'DRAW', turn, 0, 0), turn);
    say(distanceToButton(stone) < 0.5, `a draw with ${turn} turn and the right broom stops ${distanceToButton(stone).toFixed(2)} ft from the button`);
  }
  {
    const match = startNewMatch(0);
    const path = predictPath(match, stoneInHand(match));
    const { stone } = throwOn(match, 'DRAW', 0, 1);
    const late = path.at(-1).y - path.at(-24).y;
    say(late > path.at(-1).y * 0.4, `it bends as it slows: ${late.toFixed(2)} of ${path.at(-1).y.toFixed(2)} ft in the last 23 ft`);
    say(Math.hypot(stone.x - path.at(-1).x, stone.y - path.at(-1).y) < 0.01, 'and stops at the end of its predicted path');
  }
  {
    const match = startNewMatch(0);
    const { stone, stays } = throwOn(match, 'GUARD', 0, 1);
    say(stays && stone.x > LINES.hog && !isInTheHouse(stone) && stone.x < -6, `guard weight stops in front of the house, x ${stone.x.toFixed(2)}`);
  }
  for (const weight of ['TAKE-OUT', 'PEEL']) {
    for (const turn of [1, -1]) {
      const match = startNewMatch(0);
      const target = lying('gold', 0.8, 1.2);
      match.stones.push(target);
      const { stone, touches, stays } = throwOn(match, weight, broomFor(match, weight, turn, 0, 1.2), turn);
      say(!match.stones.includes(target) && touches.length > 0, `${weight} with ${turn} turn removes a stone in the house, tock at ${touches[0]?.speed.toFixed(1)} ft/s; the shooter ${stays ? `stays at x ${stone.x.toFixed(1)}` : 'goes too'}`);
      if (weight === 'TAKE-OUT') say(stays, 'and stays in play itself');
    }
  }
  {
    const match = startNewMatch(0);
    throwOn(match, 'PEEL', 0, 1);
    say(match.stones.length === 0 && match.notice === 'THROUGH THE HOUSE', `a peel that hits nothing: ${match.notice}`);
    match.stones.push(lying('red', 0, 6.5));
    match.stones.at(-1).vy = 2;
    while (isSliding(match)) stepTheIce(match, 1 / 120);
    say(match.stones.length === 0, 'a stone that reaches the side board is out of play');
    match.stones.push({ ...lying('red', -40, 0), vx: 2.5, live: true });
    while (isSliding(match)) stepTheIce(match, 1 / 120);
    say(match.stones.length === 0 && match.notice === 'SHORT OF THE HOG LINE', `a stone too light: ${match.notice}`);
  }
  for (const number of [2, 3, 4, 5, 6, 7]) {
    const match = startNewMatch(0);
    for (let i = 1; i < number; i++) match.stonesLeft[i % 2 ? 'red' : 'gold']--;
    const [mine, theirs] = number % 2 ? ['red', 'gold'] : ['gold', 'red'];
    const guard = lying(theirs, -12, 0.3);
    const other = lying(mine, 3, -3);
    match.stones.push(guard, other);
    const { touches, stays } = throwOn(match, 'PEEL', broomFor(match, 'PEEL', 1, -12.8, 0.3), 1);
    const back = match.stones.includes(guard) && guard.x === -12 && guard.y === 0.3 && !isSliding(match);
    say(touches.length > 0 && (number <= 5 ? back && !stays && match.stones.length === 2 : !match.stones.includes(guard)), `stone ${number} on a rival guard: ${back ? 'the guard is put back and the thrown stone comes off' : 'the guard is gone'}`);
  }
  {
    const match = startNewMatch(0);
    match.stonesLeft.red--;
    const inHouse = lying('red', 0, 0);
    match.stones.push(inHouse);
    throwOn(match, 'PEEL', broomFor(match, 'PEEL', 1, -0.9, 0), 1);
    say(!match.stones.includes(inHouse), 'stone 2 may remove a stone that lies in the house');
  }
  {
    const stones = [{ ...lying('red', -3, 0.4), vx: 5 }, lying('gold', 0, 0), lying('gold', 1.2, -0.5)];
    const sum = (key) => stones.reduce((all, stone) => all + stone[key], 0);
    const energy = () => stones.reduce((all, { vx, vy }) => all + vx * vx + vy * vy, 0);
    let touches = 0;
    for (let i = 0; i < 60; i++) {
      for (const stone of stones) Object.assign(stone, { x: stone.x + stone.vx / 60, y: stone.y + stone.vy / 60 });
      collideStones(stones, () => touches++);
    }
    say(touches >= 2 && Math.abs(sum('vx') - 5) < 1e-9 && Math.abs(sum('vy')) < 1e-9 && energy() < 25, `${touches} touches on ice without friction: momentum ${sum('vx').toFixed(6)} of 5, energy ${energy().toFixed(1)} of 25`);
  }
  sweepTheIce();
}

/** A match in which this team throws next, and the glaze its brushes leave: what it is called and what the brief asks of it. */
const matchFor = (team) => Object.assign(startNewMatch(0), { hammer: team === 'red' ? 'gold' : 'red' });
const ASKED = { red: { name: 'CLEAR', kind: 1, friction: 0.92, curl: 0.70, fades: 0.15 }, gold: { name: 'BLACK', kind: 2, friction: 0.90, curl: 0.30, fades: 0.05 } };
const endTheEnd = (match) => { match.endResults.push(resultOf(match)); openTheNextEnd(match); };
const passing = (path, x) => path.find((spot) => spot.x >= x);

function sweepTheIce() {
  for (const team of ['red', 'gold']) {
    const { name, kind, friction, curl, fades } = ASKED[team];
    const match = matchFor(team);
    const plain = throwOn(matchFor(team), 'GUARD', 0, 1);
    const swept = throwOn(match, 'GUARD', 0, 1, -45);
    const [a, b] = [plain.stone, swept.stone];
    say(swept.stays && b.x > a.x + 2.5 && b.x < a.x + 6, `${name}: a guard swept from 45 ft out runs ${(b.x - a.x).toFixed(1)} ft farther, to x ${b.x.toFixed(2)} and not ${a.x.toFixed(2)}`);
    const beside = passing(swept.path, a.x);
    say(Math.abs(beside.y) < Math.abs(a.y) - 0.4, `${name}: and straighter, ${(Math.abs(a.y) - Math.abs(beside.y)).toFixed(2)} ft less curl where the other one stopped (${beside.y.toFixed(2)} and ${a.y.toFixed(2)})`);
    const { curl: left, sweep, farther, straighter } = swept.ways;
    say(farther > 2.5 && straighter > 0.4, `${name}: the predicted path shows it: SWEEP ends ${farther.toFixed(1)} ft past LET IT CURL and ${straighter.toFixed(2)} ft straighter`);
    say(Math.hypot(b.x - sweep.at(-1).x, b.y - sweep.at(-1).y) < 0.05 && Math.hypot(a.x - left.at(-1).x, a.y - left.at(-1).y) < 0.05, `${name}: each stone stops at the end of its own line, ${Math.hypot(b.x - sweep.at(-1).x, b.y - sweep.at(-1).y).toFixed(3)} ft off when swept`);

    const spot = swept.path[Math.floor(swept.path.length * 0.7)];
    const cell = glazeAt(match.glaze, spot);
    say(cell.kind === kind && cell.strength === 1 && cell.lane.end === 1 && cell.lane.team === team, `${name}: the cell under the stone holds { type ${cell.kind}, strength ${cell.strength} }, lane of end ${cell.lane?.end}`);
    const slip = [startNewMatch(0), match].map((ice) => { const stone = { ...lying(team, spot.x, spot.y), vx: 6 }; slideOn(ice, stone, 1 / 60); return { slows: 6 - Math.hypot(stone.vx, stone.vy), turns: stone.vy }; });
    say(Math.abs(slip[1].slows / slip[0].slows - friction) < 0.002 && Math.abs(slip[1].turns / slip[0].turns - curl) < 0.002, `${name}: friction x${(slip[1].slows / slip[0].slows).toFixed(3)}, curl x${(slip[1].turns / slip[0].turns).toFixed(3)}`);

    endTheEnd(match);
    const [faded] = [glazeAt(match.glaze, spot)];
    say(match.end === 2 && Math.abs(faded.strength - (1 - fades)) < 1e-6 && faded.lane === cell.lane, `${name}: in end ${match.end} the lane is still there at ${percent(faded.strength)}`);
    for (let end = 3; end <= 8; end++) endTheEnd(match);
    say(Math.abs(glazeAt(match.glaze, spot).strength - (1 - fades) ** 7) < 1e-6, `${name}: and in end ${match.end} at ${percent(glazeAt(match.glaze, spot).strength)}`);
  }
  {
    const match = matchFor('red');
    throwOn(match, 'DRAW', 0, 1, -70);
    match.stones = [];
    endTheEnd(match);
    Object.assign(match, { hammer: 'gold', stonesLeft: { red: 0, gold: 1 } });
    const { stone } = throwOn(match, 'GUARD', 0, 1);
    const { stone: alone } = throwOn(Object.assign(matchFor('gold')), 'GUARD', 0, 1);
    say(stone.team === 'gold' && stone.x > alone.x + 1.5, `gold's hammer rides red's lane of end 1 and nobody sweeps it: x ${stone.x.toFixed(2)} and not ${alone.x.toFixed(2)}`);
    const at = { x: -30, y: throwOn(matchFor('gold'), 'DRAW', 0, 1).path.find(({ x }) => x > -30).y };
    const kinds = ['gold', 'red'].map((team) => {
      Object.assign(match, { stones: [], hammer: team === 'red' ? 'gold' : 'red', stonesLeft: { red: 4, gold: 4 } });
      throwOn(match, 'DRAW', 0, 1, -60);
      return glazeAt(match.glaze, at);
    });
    say(kinds[0].kind === 2 && kinds[1].kind === 1 && kinds.every(({ strength }) => strength === 1), 'the newest sweep wins the cell: gold turns it BLACK, red turns it CLEAR again');
    const next = startNewMatch(0);
    say(match.glaze.lanes.length === 3 && next.glaze.lanes.length === 0 && next.glaze.cells.every((number) => number === 0), 'the next match starts on fresh pebble, without a lane');
  }
}

/** One end by the rules: who had the hammer, the stones that lie, and what must follow. */
function playByTheRules() {
  const ends = [
    ['red', [['gold', 0, 1], ['gold', 1, 1.6], ['red', 3, 2]], 'GOLD STEALS 2', 'red'],
    ['gold', [['gold', 0, 1], ['red', 3, 2], ['gold', 5, 0]], 'GOLD SCORES 1', 'red'],
    ['red', [['red', 0, 0], ['red', 0, 5.9], ['red', -9, 0]], 'RED SCORES 2', 'gold'],
    ['gold', [['red', 6, 2.1]], 'RED STEALS 1', 'gold'],
    ['gold', [['red', -12, 0], ['gold', -8, 1]], 'BLANK END', 'gold'],
    ['red', [], 'BLANK END', 'red'],
  ];
  for (const [hammer, stones, words, next] of ends) {
    const match = Object.assign(startNewMatch(0), { hammer, stones: stones.map((stone) => lying(...stone)) });
    const told = tellTheEnd(resultOf(match));
    endTheEnd(match);
    say(told === words && match.hammer === next && whoThrowsNext(match) !== next, `hammer ${hammer}: ${told}, then ${match.hammer} has the hammer and ${whoThrowsNext(match)} throws first`);
  }
  for (const [points, stage] of [[0, 'count'], [1, 'over']]) {
    const match = Object.assign(startNewMatch(0), { end: 8, stonesLeft: { red: 0, gold: 0 }, stones: points ? [lying('red', 0, 0)] : [] });
    match.endResults = Array.from({ length: 7 }, () => ({ team: null, points: 0 }));
    playOn(match, 0);
    const wasOver = goAhead(match);
    say(wasOver === (stage === 'over') && match.end === (points ? 8 : 9), `after end 8 at ${points} – 0: ${points ? 'the match is over' : 'an extra end'}`);
  }

  const { length } = SHOT_CALLS;
  const families = Map.groupBy(SHOT_CALLS, ({ family }) => family);
  say(length === 48 && new Set(SHOT_CALLS.map(({ name }) => name)).size === 48 && [...families.values()].every((calls) => calls.length === 12), `${length} calls, all with a name of their own: ${[...families].map(([family, calls]) => `${family} ${calls.length}`).join(', ')}`);
  const think = (match, team) => { const steps = planTheCalls(match, team); for (;;) { const { done, value } = steps.next(); if (done) return value; } };
  const lies = {
    'red leads behind guards': [['red', 0, 0.3], ['red', -3, -1], ['gold', 2, 2], ['gold', 3, -3], ['gold', 4.5, 1], ['red', -11, 0.5], ['gold', -13, 0.8], ['gold', -9, 3]],
    'gold leads behind its own': [['gold', -0.5, 0], ['gold', 2.4, 0.3], ['red', 1, 3], ['red', -3.4, 1.8], ['red', -10, 0.3], ['gold', -12, -0.6], ['gold', -8.5, -1.2]],
    'bare ice': [],
  };
  const possible = new Map();
  for (const stones of Object.values(lies)) {
    const match = Object.assign(startNewMatch(0), { hammer: 'gold', stonesLeft: { red: 3, gold: 3 } });
    throwOn(Object.assign(match, { hammer: 'red' }), 'DRAW', 0, 1, -60);
    Object.assign(match, { hammer: 'gold', stonesLeft: { red: 3, gold: 3 }, stones: stones.map((stone) => lying(...stone)) });
    for (const call of think(match, 'red')) if (!possible.has(call.name)) possible.set(call.name, call.weight);
  }
  const never = SHOT_CALLS.filter(({ name }) => !possible.has(name)).map(({ name }) => name);
  say(never.length === 0, `${possible.size} of them can be played on three lies of the ice; never: ${never.join(', ') || 0}`);

  {
    const match = Object.assign(matchFor('red'), {});
    throwOn(match, 'DRAW', -4.6, 1, -70);
    endTheEnd(match);
    Object.assign(match, { hammer: 'gold', stonesLeft: { red: 0, gold: 1 }, stones: [lying('red', 1.5, 1.5)], stage: 'rest', clock: 2 });
    thinkItOver(match);
    const { call } = match;
    say(call.road?.lane.team === 'red' && call.road.feet > 20, `gold's hammer: ${call.name}, ${call.road?.feet} ft of it on your lane of end ${call.road?.lane.end}`);
    say(tellTheRoad('gold', 'red', true) === 'YOUR LANE = GOLD\'S HAMMER ROAD' && tellTheRoad('gold', 'red', false) === 'YOUR LANE = GOLD\'S ROAD', 'and the label says YOUR LANE = GOLD\'S HAMMER ROAD');
    const fresh = Object.assign(startNewMatch(0), { hammer: 'gold', stonesLeft: { red: 0, gold: 1 }, stones: [lying('red', 1.5, 1.5)], clock: 2 });
    thinkItOver(fresh);
    say(!fresh.call.road, `on fresh pebble it has no road: ${fresh.call.name}`);
    playOn(match, 3);
    let laid = 0;
    while (isSliding(match)) { playOn(match, 1 / 120); laid ||= match.glaze.lanes.at(-1).team === 'gold' ? match.glaze.lanes.at(-1).kind : 0; }
    say(laid === 2, 'gold\'s sweepers leave BLACK glaze on it');
  }
  {
    const swept = (sides) => { const match = startNewMatch(0); match.glaze.lanes.push(...sides.map((y) => ({ team: 'red', path: [{ x: 0, y }] }))); return readTheSweeper(match); };
    const habit = swept([3, -3, -2, -3]);
    say(habit?.side === 'LEFT' && habit.times === 3 && habit.of === 4, `gold reads three lanes on the left out of four: ${JSON.stringify(habit)}`);
    say(!swept([3, -3, 0, -3]) && !swept([-3, -3]), 'and nothing at all when you vary them, or have swept only twice');
  }
  for (const [what, stones] of [['a take-out', [lying('gold', 0.8, 1.2)]], ['a draw', []]]) {
    const match = Object.assign(startNewMatch(0), { stones, stage: 'aim', thinking: null });
    const weight = stones.length ? 'TAKE-OUT' : 'DRAW';
    Object.assign(match.aim, { notch: NOTCH[weight], turn: 1, broom: broomFor(match, weight, 1, 0, 1.2) });
    goAhead(match);
    let [seconds, farthest, least] = [0, 0, 1];
    while (isSliding(match)) {
      const before = { ...match.thrown };
      playOn(match, 1 / 120);
      if (!match.isSlow) continue;
      seconds += 1 / 120;
      farthest = Math.max(farthest, distanceToButton(before));
      const pace = (match.thrown.x - before.x) / (before.vx / 60);
      if (!match.thrown.touched && before.vx > 0.3) least = Math.min(least, pace);
    }
    say(seconds > 0.8 && seconds <= 1.21 && farthest <= 12 && Math.abs(least - 0.4) < 0.03, `slow motion on ${what}: ${seconds.toFixed(2)} s, at most ${farthest.toFixed(1)} ft from the button, down to x${least.toFixed(2)}`);
  }
}

/** Both skips play their own calls to the end of the match; yours has a perfect hand and gold's own sweepers. */
function playAWholeMatch(rink) {
  const match = startNewMatch(rink);
  const [made, thrown, names] = [{ red: 0, gold: 0 }, { red: 0, gold: 0 }, new Set()];
  let [roads, reads, wrong, last, longest] = [0, 0, 0, '', 0];
  for (let step = 0; step < 5e6 && match.stage !== 'over'; step++) {
    /** Not before the slide has begun: its clock starts at 0 then, and the brushes go by that clock. */
    const isYours = match.stage === 'slide' && match.thrown?.team === 'red' && isSliding(match) && match.call;
    const start = performance.now();
    playOn(match, 1 / 120, { isSweeping: Boolean(isYours) && goldSweeps(match) });
    if (match.thinking) longest = Math.max(longest, performance.now() - start);
    if (last === 'slide' && match.stage === 'rest') {
      const { team } = match.thrown;
      thrown[team]++;
      names.add(match.call.name);
      if (match.notice?.endsWith('MADE')) made[team]++;
      if (team === 'gold') { roads += Boolean(match.call.road); reads += Boolean(match.call.reads); }
    }
    last = match.stage;
    if (match.stage === 'aim' && !match.thinking) {
      takeTheCall(match, 'Digit1');
      while (Math.abs(markAt(match) - match.call.aim.notch - 0.5) > 0.03) match.clock += 0.001;
      goAhead(match);
      last = '';
    }
    if (isSliding(match)) last = 'slide';
    if (match.stage === 'count') {
      const { hammer, endResults } = match;
      const { team, stole } = endResults.at(-1);
      goAhead(match);
      if (match.hammer !== (team === 'red' ? 'gold' : team === 'gold' ? 'red' : hammer) || (stole ?? false) !== (team !== null && team !== hammer)) wrong++;
    }
  }
  const { red, gold } = scoreOfEnds(match);
  say(match.stage === 'over' && red !== gold && !wrong && match.endResults.length >= 8, `rink ${rink + 1}: ${red} – ${gold} after ${match.endResults.length} ends: ${match.endResults.map((end) => tellTheEnd(end).toLowerCase()).join(', ')}`);
  const { won, turn, glaze: { lanes } } = makeTheGlazeMap(match);
  say(!won || lanes.at(-1).end === won.lane.end, `the glaze map lights the END ${won?.lane.end} lane and lays it on top; the turning point is end ${turn.end}`);
  say(thrown.gold === match.endResults.length * 8 && made.gold > thrown.gold * 0.4 && made.gold < thrown.gold * 0.97, `gold made ${made.gold} of ${thrown.gold} calls, you ${made.red} of ${thrown.red}, ${names.size} different ones; gold rode your lanes ${roads} times and read you ${reads} times; the longest thought took ${longest.toFixed(1)} ms`);
}

/**
 * Plays seven ends of random throws, most of them swept, and the eighth until three stones are left, as fast as the
 * computer can. It is told where the game's files are, because it also runs as text inside the page.
 */
async function playALongMatch(files, rink, onRest = () => {}, lastEnd = 8) {
  const [{ startNewMatch }, { releaseFromTheHack }, { isSliding, stepTheIce }, { randomFrom }, { resultOf }, { openTheNextEnd }] = await Promise.all(
    ['match/match-state.js', 'delivery/release-from-the-hack.js', 'stones/step-the-ice.js', 'core/random-from-a-seed.js', 'match/count-the-end.js', 'match/match-of-eight-ends.js'].map((file) => import(`${files}/${file}`)));
  const random = randomFrom(rink + 1);
  const match = startNewMatch(rink);
  while (match.end < lastEnd || match.stonesLeft.red + match.stonesLeft.gold > 3) {
    if (match.stonesLeft.red + match.stonesLeft.gold === 0) { match.endResults.push(resultOf(match)); openTheNextEnd(match); }
    Object.assign(match.aim, { notch: Math.floor(random() * 12), broom: random.between(-5, 5), turn: random.oneOf([1, -1]) });
    releaseFromTheHack(match);
    const stone = match.stones.at(-1);
    const [from, to] = [random.between(-130, 20), random.between(-60, 40)];
    while (isSliding(match)) {
      match.sweeping = stone.x > from && stone.x < to;
      stepTheIce(match, 1 / 120, () => {});
    }
    if (stone) onRest(match);
  }
  Object.assign(match, { sweeping: false, stage: 'rest', clock: 2, thrown: null, notice: null });
  return match;
}

async function playLongMatches() {
  for (const rink of [Number(pictures ?? 0)]) {
    let [throws, unsound] = [0, 0];
    const match = await playALongMatch('../game/src', rink, ({ stones }) => {
      throws++;
      const lie = stones.filter(({ x }) => x < LINES.back + STONE.radius);
      const isApart = (stone, i) => lie.slice(i + 1).every((other) => Math.hypot(stone.x - other.x, stone.y - other.y) > 2 * STONE.radius - 0.01);
      if (!lie.every((stone, i) => stone.x > LINES.hog && Math.abs(stone.y) < SHEET.halfWidth && isApart(stone, i))) unsound++;
    });
    const { cells, lanes } = match.glaze;
    const show = new Set();
    let wrong = 0;
    for (let cell = 0; cell < cells.length; cell += 4) {
      if (cells[cell] <= 0) continue;
      const lane = lanes[cells[cell + 3] - 1];
      const { kind, fades } = ASKED[lane.team];
      show.add(lane);
      if (cells[cell] !== kind || Math.abs(cells[cell + 1] - (1 - fades) ** (match.end - lane.end)) > 1e-5) wrong++;
    }
    const oldest = Math.min(...[...show].map(({ end }) => end));
    say(!unsound && !wrong && lanes.length > 40, `rink ${rink + 1}, a match of ${throws} random throws: ${unsound} bad lies, ${lanes.length} lanes laid, ${show.size} still show in end ${match.end}, the oldest from end ${oldest}, ${wrong} cells with the wrong glaze or wear`);
  }
}

async function playOneWindow(lane, play, asked) {
  await withGame({ width: 1280, height: 800, lane, asked }, async (tab) => {
    await play(tab);
    say(tab.complaints.length === 0, `console errors and outside requests: ${tab.complaints.join(' | ') || 0}`);
  });
}

/** What the HUD of each picture may cover: the loss is a screen to read, the others are the game. */
const PICTURES = [['1-end-7-your-lane-is-golds-hammer-road', 0.25], ['2-riverbend-draw-take-out-and-sweeping', 0.25], ['3-win-glaze-map', 0.25], ['4-loss-gold-steals-turning-point', 0.45]];
const PICTURE_BYTES = 256 * 1024;

const takeThePictures = () => Promise.all(PICTURES.map(([name, most], i) => withGame({ width: 1280, height: 800, lane: 12 + i, asked: `?shot=${i + 1}` }, async (tab) => {
  const card = await tab.running('painter.renderer.getContext().getParameter(running.painter.renderer.getContext().getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL)');
  const { tier, width, height } = await tab.running('painter.report()');
  say(!/swiftshader|software|basic render/i.test(card) && tier === 'high' && width === 1280 && height === 800, `${name}: ${width}x${height} in ${tier} on ${card}`);
  await wait(500);
  const first = await tab.picture();
  await wait(500);
  const isStill = first.equals(await tab.picture());
  await tab.startAgain(`?shot=${i + 1}`);
  await wait(500);
  say(isStill && first.equals(await tab.picture()), `${name}: not a pixel moves, and a second load gives the same picture`);
  const { all, solid, centre, overlaps, offTheEdge } = await tab.hud();
  say(all <= most && solid <= 0.1 && centre <= 0.1 && !overlaps.length && !offTheEdge.length, `${name}: HUD ${percent(all)}, solid ${percent(solid)}, centre ${percent(centre)}, overlaps ${overlaps.join(', ') || 0}`);
  let quality = 96;
  let picture = await tab.picture(quality);
  while (picture.length > PICTURE_BYTES) picture = await tab.picture(--quality);
  say(quality >= 80, `${name}.jpg: ${picture.length} bytes at quality ${quality}`);
  say(tab.complaints.length === 0, `${name}: console errors and outside requests: ${tab.complaints.join(' | ') || 0}`);
  if (pictures) writeFileSync(join(pictures, `${name}.jpg`), picture);
})));

const PARTS = {
  ice: runTheIce,
  long: playLongMatches,
  rules: playByTheRules,
  match: () => playAWholeMatch(Number(pictures ?? 0)),
  decent: () => playADecentMatch(Number(pictures ?? 0)),
  blind: throwBlind,
  sound: () => playOneWindow(16, listenToTheGame),
  timing: () => playOneWindow(17, timeTheBar),
  turns: () => playOneWindow(8, takeTurnsWithRealKeys),
  still: () => playOneWindow(9, standStill),
  keys: () => playOneWindow(0, playWithRealKeys),
  random: () => Promise.all([playOneWindow(1, playWithRandomKeys), playOneWindow(7, playLateInAMatch, '?moment=house-of-sixteen'), playOneWindow(10, playFromTheStart)]),
  panels: () => Promise.all([
    checkPanels({ width: 1280, height: 800, lane: 2 }),
    checkPanels({ width: 384, height: 240, lane: 3 }),
  ]),
  camera: () => playOneWindow(6, watchTheDrone, '?moment=long-glide&view=drone'),
  webgl: playWithoutWebGL2,
  shots: takeThePictures,
  cost: measureTheCost,
};
if (!PARTS[part]) throw new Error(`say which part to play: ${Object.keys(PARTS).join(', ')}`);
await PARTS[part]();
console.log(failed ? `${part}: ${failed} FAILED` : `${part}: all passed`);
process.exitCode = failed ? 1 : 0;
