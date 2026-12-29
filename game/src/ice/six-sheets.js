// The six sheets: how hard each one drags on a stone and how much it lets one curl, beside plain ice at 1.
const SHEETS = [['SHEET A', 1, 1], ['SHEET B', 0.94, 1.1], ['SHEET C', 1.06, 0.9], ['SHEET D', 0.9, 0.95], ['SHEET E', 1.1, 1.15], ['SHEET F', 0.97, 1.2]]
  .map(([name, friction, curl]) => ({ name, friction, curl }));
export const sheetOf = (match) => SHEETS[match.rinkIndex % SHEETS.length];
