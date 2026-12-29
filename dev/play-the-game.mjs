// Plays the game in Chrome at real speed:  node dev/play-the-game.mjs <part> [folder for pictures]
// Parts:
//   keys     real keys and clicks through every screen, and every source file loads
//   random   45 seconds of random keys and clicks
//   panels   no panel over another or off the edge, at 1280x800 and at 384x240
//   camera   the drone keeps up with a moving stone, never leans more than 4 degrees and jumps only when the stone does
//   webgl    the message a browser without WebGL 2 gets
//   cost     what a frame really costs in each tier; run this one alone, the others can run at the same time
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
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

  const times = await frameTimes(tab, 240);
  say(at(times, 0.5) < 20, `${(1000 / at(times, 0.5)).toFixed(0)} frames a second at the display's own limit`);
  const broken = await tab.evaluate(`Promise.all(${JSON.stringify(modules)}.map((path) => import(path).then(() => null, (error) => path + ': ' + error.message))).then((all) => all.filter(Boolean))`);
  say(broken.length === 0, `${modules.length - broken.length} of ${modules.length} source files load ${broken.join('; ')}`);
}

async function playWithRandomKeys(tab) {
  const codes = ['Space', 'Enter', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyC', 'KeyH', 'KeyP', 'KeyQ', 'KeyZ'];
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
      seen.push({ x: camera.position.x, y: camera.position.y, lens: camera.fov, roll, stone: stone.x, gap: now - start });
      now - start < 13000 ? requestAnimationFrame(look) : done(seen);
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

async function playOneWindow(lane, play, asked) {
  await withGame({ width: 1280, height: 800, lane, asked }, async (tab) => {
    await play(tab);
    say(tab.complaints.length === 0, `console errors and outside requests: ${tab.complaints.join(' | ') || 0}`);
  });
}

const PARTS = {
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
