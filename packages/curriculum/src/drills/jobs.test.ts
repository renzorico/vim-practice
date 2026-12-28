import { describe, expect, it } from 'vitest';
import { createEngine } from '../../../engine/src/engine.js';
import { faultMended, JOBS, jobRoute, jobTarget } from './jobs.js';
import { DRILL_SKILLS } from './skills.js';

const engine = createEngine();

describe.each(JOBS)('job $id', job => {
  it('can be done with the keys taught by its stage, ending in Normal mode', () => {
    const allowed = DRILL_SKILLS.filter(skill => skill.stage === job.stage).at(-1)?.allowed;
    expect(allowed, job.stage).toBeDefined();
    let state = engine.init(job.lines, { line: 0, col: 0 });
    for (const key of jobRoute(job)) {
      const step = engine.step(state, key, { allowedCommands: allowed! });
      expect(step.error, `${key}: ${step.error?.message}`).toBeNull();
      state = step.state;
    }
    expect(state.mode).toBe('normal');
    expect(state.lines).toEqual(jobTarget(job));
  });
  it('starts with every fault and ends with none', () => {
    expect(job.faults.length).toBeGreaterThanOrEqual(3);
    for (const fault of job.faults) {
      expect(faultMended(fault, job.lines), fault.fault).toBe(false);
      expect(faultMended(fault, jobTarget(job)), fault.fault).toBe(true);
    }
  });
  it('says what is wrong and names no key, on rows that fit the page', () => {
    for (const { fault } of job.faults) { expect(fault).not.toMatch(/`|press|type /i); expect(fault.length).toBeLessThanOrEqual(42); }
    for (const line of [...job.lines, ...jobTarget(job)]) expect(line.length).toBeLessThanOrEqual(47);
    expect(jobTarget(job).some(line => line !== line.trimEnd())).toBe(false);
  });
});
it('covers what each written world taught', () => {
  expect([...new Set(JOBS.map(job => job.stage))]).toEqual(['harbour', 'contract', 'study', 'program', 'roll']);
  expect(new Set(JOBS.map(job => job.id)).size).toBe(JOBS.length);
});
