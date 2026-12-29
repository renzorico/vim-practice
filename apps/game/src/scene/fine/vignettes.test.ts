import { describe, expect, it } from 'vitest';
import { stages } from '../../play2/content.js';
import { VIGNETTE } from './vignetteKit.js';
import { hasVignette, vignette } from './vignettes.js';

describe('stage pictures', () => {
  it('has a picture of its own for every stage, with no hole in it', () => {
    const seen = new Set<string>();
    for (const { stage } of stages) {
      expect(hasVignette(stage.id), stage.id).toBe(true);
      const grid = vignette(stage.id);
      const pixels = Array.from({ length: VIGNETTE.width * VIGNETTE.height }, (_, at) => grid?.at(at % VIGNETTE.width, Math.floor(at / VIGNETTE.width)));
      expect(pixels.filter(color => color === undefined), stage.id).toHaveLength(0);
      seen.add(pixels.join());
    }
    expect(seen.size).toBe(stages.length);
  });
});
