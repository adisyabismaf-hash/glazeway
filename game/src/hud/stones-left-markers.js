// How many stones each team still has to throw this end.
import { writeOutlined } from './outlined-text.js';

export function drawStonesLeft(view, { match }) {
  const x = view.width - 24;
  writeOutlined(view, `RED ${match.stonesLeft.red} left`, x, view.height - 62, { size: 24, colour: '#ff9a8c', align: 'right', name: 'red stones left' });
  writeOutlined(view, `GOLD ${match.stonesLeft.gold} left`, x, view.height - 28, { size: 24, colour: '#ffd873', align: 'right', name: 'gold stones left' });
}
