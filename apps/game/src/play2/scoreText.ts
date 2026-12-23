import type { Stage } from '@escape/world';
import { scoreUnit, stagePar, unitLabel } from './stageScoring.js';

/** "9 moves", "1 key". */
export function countText(stage: Stage, count: number): string {
  return `${count} ${unitLabel(scoreUnit(stage), count)}`;
}

export const HEART_STAR_RULE = 'Each lost heart takes a star away, but one star is always yours';

/** The word "par" means nothing to most players, so the rule is spelled out: "3 stars: 8 moves or fewer, no hearts lost". */
export function threeStarRule(stage: Stage): string {
  return `3 stars: ${countText(stage, stagePar(stage))} or fewer${stage.type === 'text' ? '' : ', no hearts lost'}`;
}
