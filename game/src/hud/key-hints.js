// The keys that work right now, in the corner.
import { writeOutlined } from './outlined-text.js';

export function drawKeyHints(view) {
  writeOutlined(view, 'ESC pause', 24, view.height - 28, { size: 20, colour: '#cfe6f3', name: 'key hints' });
}
