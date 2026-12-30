// Calls that remove a stone. wants is the stone that must go, when it is not the one that is hit.
const ontoTheirs = (touch, stone) => touch && stone && { ...touch, wants: stone };
/** The side of a guard to hit so that it runs back onto the stone behind it. */
const towards = (guard, stone) => Math.max(-0.9, Math.min(0.9, ((guard.y - stone.y) / (stone.x - guard.x)) * 1.05));
const isBehind = (guard, stone) => guard && stone && Math.abs(guard.y - stone.y) < (stone.x - guard.x) * 0.5;

export const TAKEOUT_CALLS = [
  ['HIT AND STAY', 'TAKE-OUT', ({ on, theirs }) => on(theirs[0])],
  ['HIT AND ROLL LEFT', 'TAKE-OUT', ({ on, theirs }) => on(theirs[0], -0.45)],
  ['HIT AND ROLL RIGHT', 'TAKE-OUT', ({ on, theirs }) => on(theirs[0], 0.45)],
  ['HIT THE SECOND STONE', 'TAKE-OUT', ({ on, theirs }) => on(theirs[1])],
  ['HIT THE THIRD STONE', 'TAKE-OUT', ({ on, theirs }) => on(theirs[2])],
  ['DOUBLE TAKE-OUT', 'PEEL', ({ on, theirs: [a, b] }) => { const [front, back] = a && b && a.x > b.x ? [b, a] : [a, b]; return isBehind(front, back) && ontoTheirs(on(front, towards(front, back)), back); }],
  ['RUN BACK THE GUARD', 'PEEL', ({ on, theirGuards: [guard], theirs: [stone] }) => isBehind(guard, stone) && ontoTheirs(on(guard, towards(guard, stone)), stone)],
  ['RAISE TAKE-OUT', 'PEEL', ({ on, ourGuards: [guard], theirs: [stone] }) => isBehind(guard, stone) && ontoTheirs(on(guard, towards(guard, stone)), stone)],
  ['PEEL THE GUARD', 'PEEL', ({ on, theirGuards }) => on(theirGuards[0], 0.4)],
  ['PEEL THE FRONT GUARD', 'PEEL', ({ on, theirGuards }) => theirGuards[1] && on(theirGuards.at(-1), -0.4)],
  ['TICK THE GUARD', 'TAKE-OUT', ({ on, theirGuards: [guard] }) => on(guard, guard?.y > 0 ? -0.85 : 0.85)],
  ['THROW IT THROUGH', 'PEEL', ({ house }) => !house.length && { x: 20, y: 5.2 }],
];
