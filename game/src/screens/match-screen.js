// The match itself: the ice and all that lies on it, then the HUD over it.
export function createMatchScreen(iceUpwards, hudPanels) {
  function drawIce(view, game) {
    view.ctx.fillStyle = '#dcebf2';
    view.ctx.fillRect(0, 0, view.width, view.height);
    for (const drawLayer of iceUpwards) drawLayer(view, game);
  }

  return {
    drawIce,
    press(game, code, goTo) {
      if (code === 'Escape' || code === 'KeyP') goTo('pause');
    },
    update(game) {
      game.match.sweeping = game.input.isHeld('Space');
    },
    draw(view, game) {
      drawIce(view, game);
      for (const drawPanel of hudPanels) drawPanel(view, game);
    },
  };
}
