import { expect, it } from 'vitest';
import type { Difficulty } from '../phase3.js';
import { generateRep } from './generators.js';
import { DRILL_SKILLS } from './skills.js';

const DIFFICULTIES: readonly Difficulty[] = [1, 2, 3];
const SEEDS = 12;
const MAX_GOAL = 140;

it.each(DRILL_SKILLS.map(skill => [skill.id, skill.name] as const))('%s: speaks the words of the game, with its keys as keycaps', (id, name) => {
  expect(name).not.toMatch(/\b(line|object|register|motion)s?\b/i);
  for (const difficulty of DIFFICULTIES) for (let seed = 1; seed <= SEEDS; seed += 1) {
    const goal = generateRep(id, seed, difficulty).level.goalText ?? '';
    // What is quoted is the text to edit, not the game talking; keycaps hold keys.
    const said = goal.replace(/``[^]*?``|`[^`]+`/g, ' KEY ').replace(/"[^"]*"/g, ' QUOTE ');
    expect(said, goal).not.toMatch(/\b(lines?|register|blotted|string|slips?)\b/i);
    expect(said, goal).not.toContain('`');
    expect(said, goal).not.toMatch(/\b(daw|ciw|dap|dd|dw|yw)\b/);
    expect(goal.length, goal).toBeLessThanOrEqual(MAX_GOAL);
  }
});
