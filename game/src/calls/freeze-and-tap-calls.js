// Calls that touch a stone softly, or just reach it. on(stone, side) is a touch; side 0 is full, and 1 or -1 would just miss it.
const short = (stone) => stone && { x: stone.x - 1, y: stone.y };
const past = (touch, feet) => touch && { ...touch, x: touch.hit.x + feet };

export const FREEZE_AND_TAP_CALLS = [
  ['FREEZE TO THE SHOT STONE', 'DRAW', ({ theirs }) => short(theirs[0])],
  ['FREEZE TO THE SECOND STONE', 'DRAW', ({ theirs }) => short(theirs[1])],
  ['CORNER FREEZE LEFT', 'DRAW', ({ theirs: [stone] }) => stone && { x: stone.x - 0.72, y: stone.y - 0.72 }],
  ['CORNER FREEZE RIGHT', 'DRAW', ({ theirs: [stone] }) => stone && { x: stone.x - 0.72, y: stone.y + 0.72 }],
  ['TAP THE SHOT STONE BACK', 'DRAW', ({ on, theirs }) => past(on(theirs[0]), 5)],
  ['TAP THE SECOND STONE BACK', 'DRAW', ({ on, theirs }) => past(on(theirs[1]), 5)],
  ['RAISE THE GUARD', 'DRAW', ({ on, ourGuards: [guard] }) => guard && past(on(guard), 1.2 - guard.x * 1.15)],
  ['RAISE TO THE BUTTON', 'DRAW', ({ on, ours }) => { const low = ours.find(({ x }) => x < -1.8); return low && past(on(low), 0.8 - low.x * 1.15); }],
  ['CHIP IT LEFT', 'DRAW', ({ on, theirs }) => past(on(theirs[0], 0.6), 6)],
  ['CHIP IT RIGHT', 'DRAW', ({ on, theirs }) => past(on(theirs[0], -0.6), 6)],
  ['SPLIT THE GUARD', 'DRAW', ({ on, ourGuards: [guard] }) => guard && past(on(guard, guard.y > 0 ? -0.55 : 0.55), 14)],
  ['WICK AND ROLL IN', 'DRAW', ({ on, theirGuards: [guard] }) => guard && past(on(guard, guard.y > 0 ? -0.8 : 0.8), 13)],
];
