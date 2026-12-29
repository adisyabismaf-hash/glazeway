// When an end is over every lane loses a share of the glaze it has left, and its loose frost has settled.
import { GLAZE } from './glaze-speeds-and-straightens.js';

export function fadeTheGlaze({ glaze: { cells } }) {
  for (let at = 0; at < cells.length; at += 4) {
    cells[at + 1] *= 1 - GLAZE[Math.abs(cells[at])].fades;
    cells[at + 2] = 0;
  }
}
