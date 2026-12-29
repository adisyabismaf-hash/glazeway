// Plays the game in Chrome at real speed:  node dev/play-the-game.mjs <part> [folder for pictures]
// Parts, which can all run at the same time:
//   keys     real keys through every screen
//   random   45 seconds of random keys and clicks
//   panels   no panel over another or off the edge, at 1280x800 and at 384x240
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
  await tab.click(640, 475);
  say(await tab.screen() === 'rinks', 'a click on PLAY leads to rinks');
  await tab.click(495, 255);
  say(await tab.screen() === 'match', 'a click on RIVERBEND leads to match');

  const before = await tab.picture();
  await tab.keyDown('Space');
  await wait(600);
  const during = await tab.picture();
  await tab.keyUp('Space');
  await wait(150);
  const after = await tab.picture();
  say(!before.equals(during), 'holding SPACE changes the picture');
  say(before.equals(after), 'letting SPACE go changes it back');

  const frames = await tab.evaluate('new Promise((done) => { let n = 0; const start = performance.now(); const next = (now) => (now - start < 2000 ? (n++, requestAnimationFrame(next)) : done(n / 2)); requestAnimationFrame(next); })');
  say(frames > 50, `${frames.toFixed(0)} frames a second`);
  const broken = await tab.evaluate(`Promise.all(${JSON.stringify(modules)}.map((path) => import(path).then(() => null, (error) => path + ': ' + error.message))).then((all) => all.filter(Boolean))`);
  say(broken.length === 0, `${modules.length - broken.length} of ${modules.length} source files load ${broken.join('; ')}`);
}

async function playWithRandomKeys(tab) {
  const codes = ['Space', 'Enter', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyH', 'KeyP', 'KeyQ', 'KeyZ'];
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
    seen.add(await tab.screen());
    const { overlaps, offTheEdge } = await tab.hud();
    if (overlaps.length || offTheEdge.length) say(false, `on ${await tab.screen()}: ${[...overlaps, ...offTheEdge].join(', ')}`);
  }
  for (const code of down) await tab.keyUp(code);
  say(seen.size === 5, `${events} random events in ${RANDOM_SECONDS} s reached ${[...seen].sort().join(', ')}`);
}

const WAYS = { title: [], help: ['KeyH'], rinks: ['Enter'], match: ['Enter', 'Enter'], pause: ['Enter', 'Enter', 'Escape'] };

async function checkPanels({ width, height, lane }) {
  await withGame({ width, height, lane }, async (tab) => {
    for (const [name, codes] of Object.entries(WAYS)) {
      await tab.startAgain();
      for (const code of codes) await tab.tap(code);
      const report = await tab.hud();
      const arrived = await tab.screen() === name && report.panels.length > 0;
      const inBudget = name !== 'match' || (report.all <= 0.25 && report.solid <= 0.10 && report.centre <= 0.10);
      say(arrived && !report.overlaps.length && !report.offTheEdge.length && inBudget,
        `${width}x${height} ${name}: ${report.panels.length} panels, overlaps ${report.overlaps.join(', ') || 0}, off the edge ${report.offTheEdge.join(', ') || 0}`
        + (name === 'match' ? `, HUD ${percent(report.all)}, solid ${percent(report.solid)}, centre ${percent(report.centre)}` : ''));
      if (pictures) writeFileSync(join(pictures, `${name}-${width}x${height}.png`), await tab.picture());
    }
    say(tab.complaints.length === 0, `${width}x${height} console errors and outside requests: ${tab.complaints.join(' | ') || 0}`);
  });
}

async function playOneWindow(lane, play) {
  await withGame({ width: 1280, height: 800, lane }, async (tab) => {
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
};
if (!PARTS[part]) throw new Error(`say which part to play: ${Object.keys(PARTS).join(', ')}`);
await PARTS[part]();
console.log(failed ? `${part}: ${failed} FAILED` : `${part}: all passed`);
process.exitCode = failed ? 1 : 0;
