// Opens the game in the installed Chrome and drives it with real key and mouse events.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chromePath = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function untilItAnswers(url) {
  for (let tries = 0; tries < 80; tries++) {
    try { return await fetch(url); } catch { await wait(125); }
  }
  throw new Error(`${url} never answered`);
}

const KEYS = { Space: [' ', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], ArrowLeft: ['ArrowLeft', 37], ArrowUp: ['ArrowUp', 38], ArrowRight: ['ArrowRight', 39], ArrowDown: ['ArrowDown', 40] };
const keyFacts = (code) => KEYS[code] ?? (code.startsWith('Digit') ? [code.at(-1), code.charCodeAt(5)] : [code.replace('Key', '').toLowerCase(), code.replace('Key', '').charCodeAt(0)]);

/**
 * Runs play(tab) in a fresh window of the given size, then closes everything this function started.
 * Runs that go on at the same time each need a lane of their own, which keeps their ports apart.
 */
export async function withGame({ width, height, lane = 0, asked = '', chromeFlags = [] }, play) {
  const gamePort = 8191 + lane;
  const chromePort = 9391 + lane;
  const gameAddress = `http://localhost:${gamePort}/`;
  const profile = mkdtempSync(join(tmpdir(), 'glazeway-chrome-'));
  const server = spawn(process.execPath, [join(import.meta.dirname, '..', 'serve.ts'), String(gamePort)], { stdio: 'ignore' });
  const chrome = spawn(chromePath, ['--headless=new', `--remote-debugging-port=${chromePort}`, `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', ...chromeFlags, 'about:blank'], { stdio: 'ignore' });
  let socket;
  try {
    await untilItAnswers(gameAddress);
    await untilItAnswers(`http://127.0.0.1:${chromePort}/json/version`);
    const target = await (await fetch(`http://127.0.0.1:${chromePort}/json/new?about:blank`, { method: 'PUT' })).json();
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((open) => socket.addEventListener('open', open, { once: true }));

    const answers = new Map();
    const complaints = [];
    let lastId = 0;
    socket.addEventListener('message', ({ data }) => {
      const { id, result, error, method, params } = JSON.parse(data);
      if (id) return answers.get(id)(error ? Promise.reject(new Error(error.message)) : result);
      if (method === 'Runtime.exceptionThrown') complaints.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
      if (method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(params.type)) complaints.push(params.args.map((a) => a.value ?? a.description).join(' '));
      if (method === 'Log.entryAdded' && params.entry.level === 'error') complaints.push(`${params.entry.text} ${params.entry.url ?? ''}`);
      if (method === 'Network.requestWillBeSent' && !params.request.url.startsWith(gameAddress) && !params.request.url.startsWith('data:')) complaints.push(`asked the network for ${params.request.url}`);
    });
    const ask = (method, params = {}) => new Promise((answer) => {
      answers.set(++lastId, answer);
      socket.send(JSON.stringify({ id: lastId, method, params }));
    });
    const key = (type, code) => {
      const [name, number] = keyFacts(code);
      return ask('Input.dispatchKeyEvent', { type, code, key: name, windowsVirtualKeyCode: number, ...(type === 'keyDown' && name.length === 1 ? { text: name } : {}) });
    };

    const tab = {
      complaints,
      async evaluate(expression) {
        const { result, exceptionDetails } = await ask('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
      },
      screen: () => tab.evaluate('document.documentElement.dataset.screen'),
      hud: () => tab.evaluate(`import('/src/hud/hud-budget.js').then(({ hudReport }) => hudReport())`),
      /** Reads something from the running game, such as game.view or painter.report(). */
      running: (what) => tab.evaluate(`import('/src/main.js').then(({ running }) => running.${what})`),
      /** Clicks the middle of a pill by its name. */
      async clickOn(name) {
        const { boxes } = await tab.hud();
        const scale = Math.min(width / 1280, height / 800);
        await tab.click((boxes[name].x + boxes[name].width / 2) * scale, (boxes[name].y + boxes[name].height / 2) * scale);
      },
      keyDown: (code) => key('keyDown', code),
      keyUp: (code) => key('keyUp', code),
      async tap(code, heldFor = 70) { await tab.keyDown(code); await wait(heldFor); await tab.keyUp(code); await wait(90); },
      async click(x, y) {
        await ask('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
        await ask('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
        await wait(60);
        await ask('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
        await wait(90);
      },
      /** Loads the page afresh and waits until its first frame has been drawn. asked is a query such as ?moment=house-of-sixteen. */
      async startAgain(asked = '') {
        await tab.evaluate('delete document.documentElement.dataset.screen');
        await ask('Page.navigate', { url: gameAddress + asked });
        for (let tries = 0; tries < 200; tries++) {
          await wait(50);
          const screen = await tab.screen();
          if (screen === 'no-webgl2' || (screen && (await tab.hud()).panels.length)) return;
        }
        throw new Error(`the game never drew its first screen: ${complaints.join(' | ') || 'and it did not say why'}`);
      },
      /** A PNG, or with a quality from 1 to 100 a JPEG. */
      async picture(quality) { return Buffer.from((await ask('Page.captureScreenshot', quality ? { format: 'jpeg', quality } : { format: 'png' })).data, 'base64'); },
    };
    for (const domain of ['Runtime', 'Log', 'Network', 'Page']) await ask(`${domain}.enable`);
    await ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await tab.startAgain(asked);
    return await play(tab);
  } finally {
    socket?.close();
    chrome.kill();
    server.kill();
    await wait(400);
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch { /* Chrome can hold its profile a moment longer */ }
  }
}
