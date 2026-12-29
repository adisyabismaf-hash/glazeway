// Plays the game in Chrome at real speed:  node dev/play-the-game.mjs <part> [folder for pictures]
// Parts:
//   ice      the ice, the stones and the glaze alone, in Node, with no browser
//   keys     real keys and clicks through every screen, a swept stone, and every source file loads
//   random   45 seconds of random keys and clicks, once from every screen and once late in a match full of lanes
//   panels   no panel or label over another or off the edge, at 1280x800 and at 384x240, still and while a stone is swept
//   camera   the drone keeps up with a moving stone, never leans more than 4 degrees and jumps only when the stone does
//   webgl    the message a browser without WebGL 2 gets
//   cost     what a frame really costs in each tier and late in a match; run this one alone, and keys with little beside it
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { releaseFromTheHack, stoneInHand } from '../game/src/delivery/release-from-the-hack.js';
import { WEIGHTS } from '../game/src/delivery/weight-names.js';
import { distanceToButton, isInTheHouse, LINES, SHEET, STONE } from '../game/src/ice/sheet-measurements.js';
import { startNewMatch } from '../game/src/match/match-state.js';
import { predictBothWays, predictPath } from '../game/src/stones/predicted-path.js';
import { collideStones } from '../game/src/stones/stone-collision-impulse.js';
import { isSliding, slideOn, stepTheIce } from '../game/src/stones/step-the-ice.js';
import { glazeAt } from '../game/src/sweep/glaze-grid-half-foot.js';
import { wait, withGame } from './chrome.mjs';

const RANDOM_SECONDS = 45;
const [part, pictures] = process.argv.slice(2);
if (pictures) mkdirSync(pictures, { recursive: true });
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
  await tab.tap('Enter');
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

  /** On the other side of the sheet, where the red stone is out of the way. */
  await tab.tap('KeyT');
  await tab.tap('ArrowRight', 1300);
  for (let i = 0; i < 3; i++) await tab.tap('ArrowDown');
  await tab.tap('Enter');
  say(await tab.running('game.match.stones[1].team') === 'gold', 'the next stone thrown is gold');
  const live = (what) => tab.running(`game.match.stones.find((stone) => stone.live)?.${what}`);
  while (await live('x') < -40) await wait(10);
  await tab.keyDown('Space');
  await wait(80);
  const promised = await tab.running('game.match.ahead.sweep.at(-1)');
  await rest();
  await tab.keyUp('Space');
  const [asThrown, swept] = [await tab.running('game.match.stones[1].asThrown.at(-1)'), await tab.running('game.match.stones[1]')];
  say(!swept.touched && swept.x > asThrown.x + 8, `real SPACE from 40 ft out: thrown to stop at x ${asThrown.x.toFixed(2)}, swept to x ${swept.x.toFixed(2)}`);
  say(Math.hypot(swept.x - promised.x, swept.y - promised.y) < 0.35, `and it stops ${Math.hypot(swept.x - promised.x, swept.y - promised.y).toFixed(2)} ft from the end of the SWEEP line it was shown`);

  const times = await frameTimes(tab, 240);
  say(at(times, 0.5) < 20, `${(1000 / at(times, 0.5)).toFixed(0)} frames a second at the display's own limit`);
  const broken = await tab.evaluate(`Promise.all(${JSON.stringify(modules)}.map((path) => import(path).then(() => null, (error) => path + ': ' + error.message))).then((all) => all.filter(Boolean))`);
  say(broken.length === 0, `${modules.length - broken.length} of ${modules.length} source files load ${broken.join('; ')}`);
}

/** The keys that lead from the title to each screen. */
const WAYS = { title: [], help: ['KeyH'], rinks: ['Enter'], match: ['Enter', 'Enter'], pause: ['Enter', 'Enter', 'Escape'] };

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
  const codes = ['Space', 'Enter', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyC', 'KeyH', 'KeyP', 'KeyQ', 'KeyT', 'Enter'];
  const seen = {};
  let events = 0;
  for (const [start, way] of Object.entries(WAYS)) {
    await tab.startAgain();
    for (const code of way) await tab.tap(code);
    seen[await tab.screen()] ??= 0;
    events += await pressAtRandom(tab, { codes, seconds: RANDOM_SECONDS / 5, longest: 60, clicks: 0.12 }, async () => {
      const screen = await tab.screen();
      seen[screen] = (seen[screen] ?? 0) + 1;
      const { overlaps, offTheEdge } = await tab.hud();
      if (overlaps.length || offTheEdge.length) say(false, `on ${screen}, starting at ${start}: ${[...overlaps, ...offTheEdge].join(', ')}`);
      if (!await areTheStonesSound(tab)) say(false, 'a stone is nowhere');
    });
  }
  say(Object.keys(seen).length === 5, `${events} random events in ${RANDOM_SECONDS} s, a fifth of the time from each screen: ${Object.entries(seen).map(([screen, times]) => `${screen} ${times}`).join(', ')}`);
}

/** Puts a long match of random throws in the place of the one on screen, and says how many lanes it left. */
const jumpLateIntoAMatch = (tab) => tab.evaluate(`import('/src/main.js').then(async ({ running: { game } }) => (game.match = await (${playALongMatch})('/src', 2)).glaze.lanes.length)`);

async function playLateInAMatch(tab) {
  const before = await jumpLateIntoAMatch(tab);
  const codes = ['Space', 'Space', 'Enter', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyC', 'KeyT'];
  const [{ frames, bad, most }, events] = await Promise.all([
    watchTheWords(tab, [], RANDOM_SECONDS),
    pressAtRandom(tab, { codes, seconds: RANDOM_SECONDS, longest: 300 }, async () => { if (!await areTheStonesSound(tab)) say(false, 'a stone is nowhere'); }),
  ]);
  const after = await tab.running('game.match.glaze.lanes.length');
  say(frames > 600 && after > before, `${events} random events in end 8 of a match with ${before} lanes laid ${after - before} more`);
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
      for (const code of codes) await tab.tap(code);
      await check(name, name);
    }
    for (const thrown of [false, true]) {
      await tab.startAgain('?moment=house-of-sixteen');
      if (!thrown) await tab.evaluate(`import('/src/main.js').then(({ running: { game } }) => { game.match.stones.pop(); })`);
      await tab.evaluate(`import('/src/main.js').then(({ running: { game } }) => { game.match.notice = 'FREE GUARD: STONES PUT BACK'; })`);
      await wait(200);
      await check(`notice-while-${thrown ? 'sliding' : 'aiming'}`, 'match');
    }
    for (const view of ['judge', 'drone']) {
      await tab.startAgain(`?moment=house-of-sixteen&view=${view}`);
      await tab.keyDown('Space');
      await wait(500);
      await check(`end-7-from-the-${view}`, 'match');
      await tab.keyUp('Space');
    }
    for (const [view, words] of [['judge', ['brush trail', 'end 4 lane', 'end 4 lane 2', 'sweep line', 'curl line']], ['drone', ['brush trail', 'end 4 lane', 'sweep line', 'curl line']]]) {
      await tab.startAgain(`?moment=riding-an-old-lane&view=${view}`);
      await tab.keyDown('Space');
      const { frames, bad, most, seldom } = await watchTheWords(tab, words);
      await tab.keyUp('Space');
      say(frames > 100 && !bad.length && !seldom.length, `${width}x${height} a swept stone to its rest from the ${view}: ${frames} frames, bad ones ${bad.slice(0, 3).join('; ') || 0}, HUD at most ${percent(most.all)}, centre ${percent(most.centre)}, missing in most frames: ${seldom.join(', ') || 0}`);
    }
    say(tab.complaints.length === 0, `${width}x${height} console errors and outside requests: ${tab.complaints.join(' | ') || 0}`);
  });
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

async function measureTheCost() {
  const chromeFlags = ['--disable-gpu-vsync', '--disable-frame-rate-limit'];
  await withGame({ width: 1280, height: 800, lane: 5, chromeFlags }, async (tab) => {
    const measure = async (view, tier, late) => {
      await tab.startAgain(`?moment=${late ? 'house-of-sixteen' : 'long-glide'}&view=${view}&tier=${tier}`);
      if (late) { await jumpLateIntoAMatch(tab); await tab.tap('Enter'); }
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
const ASKED = { red: { name: 'CLEAR', kind: 1, friction: 0.80, curl: 0.70, fades: 0.15 }, gold: { name: 'BLACK', kind: 2, friction: 0.65, curl: 0.30, fades: 0.05 } };
const passing = (path, x) => path.find((spot) => spot.x >= x);

function sweepTheIce() {
  for (const team of ['red', 'gold']) {
    const { name, kind, friction, curl, fades } = ASKED[team];
    const match = matchFor(team);
    const plain = throwOn(matchFor(team), 'GUARD', 0, 1);
    const swept = throwOn(match, 'GUARD', 0, 1, -45);
    const [a, b] = [plain.stone, swept.stone];
    say(swept.stays && b.x > a.x + 5, `${name}: a guard swept from 45 ft out runs ${(b.x - a.x).toFixed(1)} ft farther, to x ${b.x.toFixed(2)} and not ${a.x.toFixed(2)}`);
    const beside = passing(swept.path, a.x);
    say(Math.abs(beside.y) < Math.abs(a.y) - 0.5, `${name}: and straighter, ${(Math.abs(a.y) - Math.abs(beside.y)).toFixed(2)} ft less curl where the other one stopped (${beside.y.toFixed(2)} and ${a.y.toFixed(2)})`);
    const { curl: left, sweep, farther, straighter } = swept.ways;
    say(farther > 5 && straighter > 0.5, `${name}: the predicted path shows it: SWEEP ends ${farther.toFixed(1)} ft past LET IT CURL and ${straighter.toFixed(2)} ft straighter`);
    say(Math.hypot(b.x - sweep.at(-1).x, b.y - sweep.at(-1).y) < 0.05 && Math.hypot(a.x - left.at(-1).x, a.y - left.at(-1).y) < 0.05, `${name}: each stone stops at the end of its own line, ${Math.hypot(b.x - sweep.at(-1).x, b.y - sweep.at(-1).y).toFixed(3)} ft off when swept`);

    const spot = swept.path[Math.floor(swept.path.length * 0.7)];
    const cell = glazeAt(match.glaze, spot);
    say(cell.kind === kind && cell.strength === 1 && cell.lane.end === 1 && cell.lane.team === team, `${name}: the cell under the stone holds { type ${cell.kind}, strength ${cell.strength} }, lane of end ${cell.lane?.end}`);
    const slip = [startNewMatch(0), match].map((ice) => { const stone = { ...lying(team, spot.x, spot.y), vx: 6 }; slideOn(ice, stone, 1 / 60); return { slows: 6 - Math.hypot(stone.vx, stone.vy), turns: stone.vy }; });
    say(Math.abs(slip[1].slows / slip[0].slows - friction) < 0.002 && Math.abs(slip[1].turns / slip[0].turns - curl) < 0.002, `${name}: friction x${(slip[1].slows / slip[0].slows).toFixed(3)}, curl x${(slip[1].turns / slip[0].turns).toFixed(3)}`);

    match.stonesLeft = { red: 0, gold: 0 };
    releaseFromTheHack(match);
    const [faded] = [glazeAt(match.glaze, spot)];
    say(match.end === 2 && Math.abs(faded.strength - (1 - fades)) < 1e-6 && faded.lane === cell.lane, `${name}: in end ${match.end} the lane is still there at ${percent(faded.strength)}`);
    for (let end = 3; end <= 8; end++) { match.stonesLeft = { red: 0, gold: 0 }; releaseFromTheHack(match); }
    say(Math.abs(glazeAt(match.glaze, spot).strength - (1 - fades) ** 7) < 1e-6, `${name}: and in end ${match.end} at ${percent(glazeAt(match.glaze, spot).strength)}`);
  }
  {
    const match = matchFor('red');
    throwOn(match, 'DRAW', 0, 1, -70);
    Object.assign(match, { stones: [], stonesLeft: { red: 0, gold: 0 } });
    releaseFromTheHack(match);
    Object.assign(match, { hammer: 'gold', stonesLeft: { red: 0, gold: 1 } });
    const { stone } = throwOn(match, 'GUARD', 0, 1);
    const { stone: alone } = throwOn(Object.assign(matchFor('gold')), 'GUARD', 0, 1);
    say(stone.team === 'gold' && stone.x > alone.x + 3, `gold's hammer rides red's lane of end 1 and nobody sweeps it: x ${stone.x.toFixed(2)} and not ${alone.x.toFixed(2)}`);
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

/**
 * Plays seven ends of random throws, most of them swept, and the eighth until three stones are left, as fast as the
 * computer can. It is told where the game's files are, because it also runs as text inside the page.
 */
async function playALongMatch(files, rink, onRest = () => {}) {
  const [{ startNewMatch }, { releaseFromTheHack }, { isSliding, stepTheIce }, { randomFrom }] = await Promise.all(
    ['match/match-state.js', 'delivery/release-from-the-hack.js', 'stones/step-the-ice.js', 'core/random-from-a-seed.js'].map((file) => import(`${files}/${file}`)));
  const random = randomFrom(rink + 1);
  const match = startNewMatch(rink);
  while (match.end < 8 || match.stonesLeft.red + match.stonesLeft.gold > 3) {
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
  match.sweeping = false;
  return match;
}

async function playLongMatches() {
  for (const rink of [0, 5, 11]) {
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

const PARTS = {
  ice: () => { runTheIce(); return playLongMatches(); },
  keys: () => playOneWindow(0, playWithRealKeys),
  random: () => Promise.all([playOneWindow(1, playWithRandomKeys), playOneWindow(7, playLateInAMatch, '?moment=house-of-sixteen')]),
  panels: () => Promise.all([
    checkPanels({ width: 1280, height: 800, lane: 2 }),
    checkPanels({ width: 384, height: 240, lane: 3 }),
  ]),
  camera: () => playOneWindow(6, watchTheDrone, '?moment=long-glide&view=drone'),
  webgl: playWithoutWebGL2,
  cost: measureTheCost,
};
if (!PARTS[part]) throw new Error(`say which part to play: ${Object.keys(PARTS).join(', ')}`);
await PARTS[part]();
console.log(failed ? `${part}: ${failed} FAILED` : `${part}: all passed`);
process.exitCode = failed ? 1 : 0;
