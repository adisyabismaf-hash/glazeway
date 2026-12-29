// Asks the browser for WebGL 2 before anything is drawn, and says what to do when it has none.
const HELP = {
  heading: 'This rink needs WebGL 2',
  why: 'GLAZEWAY draws its ice with the graphics card, and this browser did not let it. To play:',
  steps: [
    'Open the game in an up-to-date desktop Chrome, Edge or Firefox.',
    'In Chrome, open Settings, then System, and turn on "Use graphics acceleration when available".',
    'Restart the browser and open the game again.',
  ],
};

export function sayWebGL2IsMissing(page = document) {
  const notice = page.createElement('section');
  notice.id = 'no-webgl2';
  notice.setAttribute('role', 'alert');
  const heading = page.createElement('h1');
  heading.textContent = HELP.heading;
  const why = page.createElement('p');
  why.textContent = HELP.why;
  const steps = page.createElement('ol');
  for (const step of HELP.steps) steps.appendChild(page.createElement('li')).textContent = step;
  notice.append(heading, why, steps);
  page.body.replaceChildren(notice);
  page.documentElement.dataset.screen = 'no-webgl2';
}

/** Returns the WebGL 2 context of the canvas, or null after telling the player why there is none. */
export function openWebGL2(canvas) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!context) sayWebGL2IsMissing();
  return context;
}
