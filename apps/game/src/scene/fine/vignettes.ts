import { FineGrid } from './grid.js';
import { VIGNETTE } from './vignetteKit.js';
import { DEEP } from './vignettesDeep.js';
import { LAND } from './vignettesLand.js';

const SCENES = { ...LAND, ...DEEP };
export const hasVignette = (stageId: string): boolean => Object.hasOwn(SCENES, stageId);
/** The picture of one stage: who is there and what is to be done, not the field itself. */
export function vignette(stageId: string): FineGrid | undefined {
  const scene = Object.hasOwn(SCENES, stageId) ? SCENES[stageId] : undefined;
  if (!scene) return undefined;
  const grid = new FineGrid(VIGNETTE.width, VIGNETTE.height);
  scene(grid);
  return grid;
}
