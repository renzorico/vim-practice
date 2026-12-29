import { expect, it } from 'vitest';
import { stages } from './content.js';
import { stageStart } from './trial.js';

it('reaches the start of every stage by playing the ones before it', () => {
  const last = stages.at(-1)!.stage.id;
  const story = stageStart(last);
  expect(story?.clearedStages).toEqual(stages.slice(0, -1).map(entry => entry.stage.id));
  expect(story?.statues).toEqual(['O', 'E', 'R', 'D', 'Q', 'A']);
  expect(stageStart('nowhere')).toBeNull();
});
