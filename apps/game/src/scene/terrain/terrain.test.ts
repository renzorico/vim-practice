import { expect, it } from 'vitest';
import { particleCount, shadowScale } from './life.js';

it('caps ambient particles and suppresses motion in dark or reduced-motion stages', () => {
  expect(particleCount(false, false, 'quarry')).toBe(24);
  expect(particleCount(true, false, 'quarry')).toBe(0);
  expect(particleCount(false, true, 'quarry')).toBe(0);
  expect(shadowScale(30)).toBeLessThan(shadowScale(0));
});
