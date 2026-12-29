// Shows one screen at a time and passes keys, clicks and time to it alone.

/** What is filmed behind a screen that does not say otherwise: a match in full swing, from the drone. */
const behindTheWords = (game) => ({ match: game.backdrop, view: 'drone' });

/** Dims the rink from the edges in, so that words on it stay easy to read. */
export function dimTheRink({ ctx, width, height }, strength = 0.62) {
  const shade = ctx.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, `rgba(7, 20, 38, ${strength})`);
  shade.addColorStop(0.55, `rgba(7, 20, 38, ${strength * 0.62})`);
  shade.addColorStop(1, `rgba(7, 20, 38, ${strength})`);
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
}

export function createScreenSwitch(game, screens, first = 'title') {
  let current = first;

  function goTo(name) {
    if (!screens[name]) throw new Error(`no screen called ${name}`);
    current = name;
    game.input.letGoOfEverything();
    document.documentElement.dataset.screen = name;
    screens[name].enter?.(game);
  }
  goTo(first);

  return {
    goTo,
    press: (code) => screens[current].press?.(game, code, goTo),
    click: (point) => screens[current].click?.(game, point, goTo),
    update: (seconds) => screens[current].update?.(game, seconds, goTo),
    /** { match, view, shift, still }: what the 3D camera films while this screen is up. */
    shot: () => (screens[current].shot ?? behindTheWords)(game),
    draw: (view) => screens[current].draw(view, game),
  };
}
