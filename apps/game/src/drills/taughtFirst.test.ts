import { expect, it } from 'vitest';
import { DRILL_SKILLS } from '@escape/curriculum';
import { stages } from '../play2/content.js';
import { introducedAt, keyForKeycap } from '../play2/introducedAt.js';

const order = stages.map(({ stage }) => stage.id);

it('no stage offers to practise a key that a later stage teaches', () => {
  const early = DRILL_SKILLS.flatMap(skill => skill.keys.flatMap(key => {
    const taughtIn = introducedAt[keyForKeycap(key) ?? ''];
    return taughtIn !== undefined && order.indexOf(taughtIn) > order.indexOf(skill.stage) ? [`${skill.stage} practises ${key}, taught in ${taughtIn}`] : [];
  }));
  expect(early).toEqual([]);
});
