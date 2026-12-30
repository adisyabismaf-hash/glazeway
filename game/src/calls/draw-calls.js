// Calls that come to rest in the house.
export const DRAW_CALLS = [
  ['DRAW TO THE BUTTON', 'DRAW', () => ({ x: 0, y: 0 })],
  ['DRAW THE TOP FOUR-FOOT', 'DRAW', () => ({ x: -1.6, y: 0 })],
  ['DRAW THE BACK FOUR-FOOT', 'DRAW', () => ({ x: 1.5, y: 0 })],
  ['DRAW LEFT OF THE BUTTON', 'DRAW', () => ({ x: 0, y: -1.7 })],
  ['DRAW RIGHT OF THE BUTTON', 'DRAW', () => ({ x: 0, y: 1.7 })],
  ['DRAW THE LEFT EIGHT-FOOT', 'DRAW', () => ({ x: -0.5, y: -3.3 })],
  ['DRAW THE RIGHT EIGHT-FOOT', 'DRAW', () => ({ x: -0.5, y: 3.3 })],
  ['DRAW THE TOP EIGHT-FOOT', 'DRAW', () => ({ x: -3.4, y: 0 })],
  ['COME AROUND THE GUARD', 'DRAW', ({ guards: [guard] }) => guard && { x: -0.8, y: guard.y * 0.6 }],
  ['DRAW FOR SECOND SHOT', 'DRAW', ({ ours, leads }) => leads && { x: ours[0].x - 0.4, y: ours[0].y + (ours[0].y > 0 ? -1.3 : 1.3) }],
  ['HIDE BEHIND THE HOUSE STONES', 'DRAW', ({ house: [stone] }) => stone && { x: Math.min(4.6, stone.x + 1.7), y: stone.y }],
  ['DRAW DOWN THE LANE', 'DRAW', ({ lane, along }) => lane && along(lane, -0.6)],
];
