// Calls that stop short to protect. Each is a name, a weight and the spot it asks for, read from the ice; no spot, no call.
export const GUARD_CALLS = [
  ['CENTRE GUARD', 'GUARD', () => ({ x: -12.5, y: 0 })],
  ['LONG CENTRE GUARD', 'GUARD', () => ({ x: -16.5, y: 0 })],
  ['TIGHT CENTRE GUARD', 'GUARD', () => ({ x: -8.6, y: 0 })],
  ['LEFT CORNER GUARD', 'GUARD', () => ({ x: -10.5, y: -4 })],
  ['RIGHT CORNER GUARD', 'GUARD', () => ({ x: -10.5, y: 4 })],
  ['LONG LEFT CORNER GUARD', 'GUARD', () => ({ x: -15, y: -4.4 })],
  ['LONG RIGHT CORNER GUARD', 'GUARD', () => ({ x: -15, y: 4.4 })],
  ['COVER THE SHOT STONE', 'GUARD', ({ ours, leads }) => leads && { x: -9.5, y: ours[0].y }],
  ['COVER THE SECOND STONE', 'GUARD', ({ ours, leads }) => leads && ours[1] && { x: -10.5, y: ours[1].y }],
  ['DOUBLE THE GUARD', 'GUARD', ({ ourGuards: [guard] }) => guard && { x: Math.max(-19, guard.x - 3), y: guard.y }],
  ['BLOCK THE LANE', 'GUARD', ({ lane, along }) => lane && along(lane, -13)],
  ['BITE THE TOP TWELVE', 'GUARD', () => ({ x: -6.1, y: 0 })],
];
