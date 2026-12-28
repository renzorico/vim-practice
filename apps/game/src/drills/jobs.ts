import { DRILL_SKILLS, JOBS, jobTarget, type DrillSkill, type Job } from '@escape/curriculum';
import type { EngineState } from '@escape/engine';

/** The Copybook's entry for whole jobs. It stands beside the skills but has no exercises of ten and no keys of its own. */
export const WHOLE_JOBS: DrillSkill = { id: 'job.whole', name: 'Whole jobs', keys: [], stage: '', allowed: [] };

/** The jobs whose keys the player has met, in order. */
export function openJobs(clearedStages: readonly string[]): readonly Job[] {
  return JOBS.filter(job => clearedStages.includes(job.stage));
}

/** Everything the player has learned: a job never forbids a key that a later stage taught. */
export function jobCommands(clearedStages: readonly string[]): readonly string[] {
  return DRILL_SKILLS.filter(skill => clearedStages.includes(skill.stage)).at(-1)?.allowed ?? [];
}

export function jobDone(job: Job, engine: EngineState): boolean {
  const target = jobTarget(job);
  return engine.mode === 'normal' && engine.lines.length === target.length && engine.lines.every((line, index) => line === target[index]);
}
