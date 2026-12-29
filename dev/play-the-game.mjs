// Plays the game in Chrome at real speed:  node dev/play-the-game.mjs <part> [folder for pictures]
// Parts:
//   ice      the ice and the stones alone, in Node, with no browser
//   keys     real keys and clicks through every screen, and every source file loads
//   random   45 seconds of random keys and clicks
//   panels   no panel over another or off the edge, at 1280x800 and at 384x240
//   camera   the drone keeps up with a moving stone, never leans more than 4 degrees and jumps only when the stone does
//   webgl    the message a browser without WebGL 2 gets
//   cost     what a frame really costs in each tier; run this one alone, the others can run at the same time
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { releaseFromTheHack, stoneInHand } from '../game/src/delivery/release-from-the-hack.js';
import { WEIGHTS } from '../game/src/delivery/weight-names.js';
import { distanceToButton, isInTheHouse, LINES } from '../game/src/ice/sheet-measurements.js';
import { startNewMatch } from '../game/src/match/match-state.js';
import { predictPath } from '../game/src/stones/predicted-path.js';
import { isSliding, stepTheIce } from '../game/src/stones/step-the-ice.js';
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

  const hudPicture = () => tab.evaluate(`document.getElementById('hud').toDataURL()`);
  const before = await hudPicture();
  await tab.keyDown('Space');
  await wait(600);
  const during = await hudPicture();
  const sweeping = await tab.running('game.match.sweeping');
  await tab.keyUp('Space');
  await wait(150);
  const after = await hudPicture();
  say(before !== during && sweeping, 'holding SPACE sweeps and lights the prompt');
  say(before === after && !await tab.running('game.match.sweeping'), 'letting SPACE go changes both back');

  const start = Date.now();
  while (await tab.running('game.match.stones.some((stone) => stone.live)') && Date.now() - start < 20000) await wait(100);
  const [thrown] = await tab.running('game.match.stones');
  say(thrown && Math.hypot(thrown.x, thrown.y) < 6.4, `the draw comes to rest in the house, x ${thrown?.x.toFixed(2)} y ${thrown?.y.toFixed(2)}, ${((Date.now() - start) / 1000).toFixed(1)} s later`);
  await tab.tap('Enter');
  say(await tab.running('game.match.stones[1].team') === 'gold', 'the next stone thrown is gold');

  const times = await frameTimes(tab, 240);
  say(at(times, 0.5) < 20, `${(1000 / at(times, 0.5)).toFixed(0)} frames a second at the display's own limit`);
  const broken = await tab.evaluate(`Promise.all(${JSON.stringify(modules)}.map((path) => import(path).then(() => null, (error) => path + ': ' + error.message))).then((all) => all.filter(Boolean))`);
  say(broken.length === 0, `${modules.length - broken.length} of ${modules.length} source files load ${broken.join('; ')}`);
}

async function playWithRandomKeys(tab) {
  const codes = ['Space', 'Enter', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyC', 'KeyH', 'KeyP', 'KeyQ', 'KeyT', 'Enter'];
  const seen = new Set();
  const down = new Set();
  let events = 0;
  const until = Date.now() + RANDOM_SECONDS * 1000;
  while (Date.now() < until) {
    const code = codes[Math.floor(Math.random() * codes.length)];
    if (Math.random() < 0.12) await tab.click(Math.random() * 1280, Math.random() * 800);
    else if (down.delete(code)) await tab.keyUp(code);
    else { down.add(code); await tab.keyDown(code); }
    events++;
    await wait(15 + Math.random() * 60);
    const screen = await tab.screen();
    seen.add(screen);
    const { overlaps, offTheEdge } = await tab.hud();
    if (overlaps.length || offTheEdge.length) say(false, `on ${screen}: ${[...overlaps, ...offTheEdge].join(', ')}`);
  }
  for (const code of down) await tab.keyUp(code);
  say(seen.size === 5, `${events} random events in ${RANDOM_SECONDS} s reached ${[...seen].sort().join(', ')}`);
}

const WAYS = { title: [], help: ['KeyH'], rinks: ['Enter'], match: ['Enter', 'Enter'], pause: ['Enter', 'Enter', 'Escape'] };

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
    say(tab.complaints.length === 0, `${width}x${height} console errors and outside requests: ${tab.complaints.join(' | ') || 0}`);
  });
}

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
    for (const view of ['judge', 'drone']) {
      for (const tier of ['high', 'medium', 'low']) {
        await tab.startAgain(`?moment=long-glide&view=${view}&tier=${tier}`);
        await wait(700);
        const times = await frameTimes(tab, 300);
        const { width, height, calls, triangles } = await tab.running('painter.report()');
        say(at(times, 0.5) < 16.7, `${view} in ${tier}, ${width}x${height}: median ${at(times, 0.5).toFixed(1)} ms, p95 ${at(times, 0.95).toFixed(1)} ms, ${calls} calls, ${triangles} triangles`);
      }
    }
  });
}

const NOTCH = Object.fromEntries(WEIGHTS.map(({ name }, i) => [name, i * 3 + 1]));
const lying = (team, x, y) => ({ team, x, y, vx: 0, vy: 0, turn: 1, angle: 0 });

/** Throws one stone and lets the ice run until nothing moves. Returns the stone, the touches and the seconds it took. */
function throwOn(match, weight, broom, turn) {
  Object.assign(match.aim, { notch: NOTCH[weight], broom, turn });
  releaseFromTheHack(match);
  const stone = match.stones.at(-1);
  const touches = [];
  let seconds = 0;
  for (; isSliding(match) && seconds < 60; seconds += 1 / 120) stepTheIce(match, 1 / 120, (touch) => touches.push(touch));
  return { stone, touches, seconds, stays: match.stones.includes(stone) };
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
  for (const number of [2, 3, 4, 5, 6]) {
    const match = startNewMatch(0);
    for (let i = 1; i < number; i++) match.stonesLeft[i % 2 ? 'red' : 'gold']--;
    const [mine, theirs] = number % 2 ? ['red', 'gold'] : ['gold', 'red'];
    const guard = lying(theirs, -12, 0.3);
    const other = lying(mine, 3, -3);
    match.stones.push(guard, other);
    const { touches, stays } = throwOn(match, 'PEEL', broomFor(match, 'PEEL', 1, -12.8, 0.3), 1);
    const back = match.stones.includes(guard) && guard.x === -12 && guard.y === 0.3 && !isSliding(match);
    say(touches.length > 0 && (number < 5 ? back && !stays && match.stones.length === 2 : !match.stones.includes(guard)), `stone ${number} on a rival guard: ${back ? 'the guard is put back and the thrown stone comes off' : 'the guard is gone'}`);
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
    const match = { stones: [{ ...lying('red', -3, 0.4), vx: 5 }, lying('gold', 0, 0), lying('gold', 1.2, -0.5)] };
    const sum = (key) => match.stones.reduce((all, stone) => all + stone[key], 0);
    const energy = () => match.stones.reduce((all, { vx, vy }) => all + vx * vx + vy * vy, 0);
    Object.assign(match, { ...startNewMatch(0), stones: match.stones });
    match.glaze.friction.fill(0);
    match.glaze.curl.fill(0);
    let touches = 0;
    for (let i = 0; i < 60; i++) stepTheIce(match, 1 / 120, () => touches++);
    say(touches >= 2 && Math.abs(sum('vx') - 5) < 1e-9 && Math.abs(sum('vy')) < 1e-9 && energy() < 25, `${touches} touches on ice without friction: momentum ${sum('vx').toFixed(6)} of 5, energy ${energy().toFixed(1)} of 25`);
  }
  {
    const plain = startNewMatch(0);
    const glazed = startNewMatch(0);
    for (let x = -60; x < 16; x += 0.5) for (let y = -7.25; y < 7.5; y += 0.5) { glazed.glaze.friction[glazed.glaze.cellAt(x, y)] = 0.8; glazed.glaze.curl[glazed.glaze.cellAt(x, y)] = 0.7; }
    const spin = (match) => predictPath(match, stoneInHand({ ...match, aim: { broom: 0, turn: 1, notch: NOTCH.GUARD } })).at(-1);
    const [a, b] = [spin(plain), spin(glazed)];
    const bendAt = (match, x) => predictPath(match, stoneInHand({ ...match, aim: { broom: 0, turn: 1, notch: NOTCH.DRAW } })).find((spot) => spot.x > x).y;
    say(b.x > a.x + 5, `glaze cells read: with friction x0.80 a guard runs ${(b.x - a.x).toFixed(1)} ft farther`);
    say(bendAt(glazed, -3) < bendAt(plain, -3) - 0.4, `and with curl x0.70 it is ${(bendAt(plain, -3) - bendAt(glazed, -3)).toFixed(2)} ft straighter at the front of the house`);
  }
}

async function playOneWindow(lane, play, asked) {
  await withGame({ width: 1280, height: 800, lane, asked }, async (tab) => {
    await play(tab);
    say(tab.complaints.length === 0, `console errors and outside requests: ${tab.complaints.join(' | ') || 0}`);
  });
}

const PARTS = {
  ice: runTheIce,
  keys: () => playOneWindow(0, playWithRealKeys),
  random: () => playOneWindow(1, playWithRandomKeys),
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
