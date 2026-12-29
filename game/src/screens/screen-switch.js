// Shows one screen at a time and passes keys, clicks and time to it alone.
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
    draw: (view) => screens[current].draw(view, game),
  };
}
