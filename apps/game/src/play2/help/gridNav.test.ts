import { expect, it } from 'vitest';
import { nextSpot } from './gridNav.js';

/** Two rows: three keys above, two wide ones below. */
const spots = [
  { left: 0, top: 0, width: 10 }, { left: 20, top: 0, width: 10 }, { left: 40, top: 0, width: 10 },
  { left: 0, top: 30, width: 20 }, { left: 30, top: 30, width: 20 },
];
it.each([
  [0, 'left', 0], [0, 'right', 1], [2, 'right', 3], [4, 'right', 4], [3, 'left', 2],
  [0, 'down', 3], [2, 'down', 4], [4, 'up', 2], [3, 'up', 0], [1, 'up', 1], [4, 'down', 4],
] as const)('from key %i, %s goes to key %i', (from, step, to) => {
  expect(nextSpot(spots, from, step)).toBe(to);
});
