// Random numbers that come out the same for the same seed, so a rink looks the same every time it is built.
export function randomFrom(seed) {
  let state = (seed * 2654435761) >>> 0;
  const next = () => {
    state = (state + 0x9e3779b9) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 0x85ebca6b);
    mixed = Math.imul(mixed ^ (mixed >>> 13), 0xc2b2ae35);
    return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296;
  };
  next.between = (low, high) => low + (high - low) * next();
  next.oneOf = (list) => list[Math.floor(next() * list.length)];
  return next;
}
