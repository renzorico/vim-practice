import { expect, it } from 'vitest';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim } from '@escape/world';
import { content, program, programLegend, stages, study } from './content.js';
import { createSession, PROGRAM_COMMANDS, STUDY_COMMANDS, type Session } from './session.js';

const storyEngine = createStoryEngine();
const controller = createSession({ sim: createWorldSim(createEngine()), storyEngine, content, stages, stage: program, legend: programLegend });
const book = program.scripts[0]!;
function dismiss(session: Session): Session {
  let next = session;
  for (let count = 0; next.queue.length || next.clearCard; count++) {
    if (count > 80) throw new Error('Dialogue loop');
    next = controller.reduce(next, '<CR>');
  }
  return next;
}
const keys = (session: Session, route: string) => parseKeys(route).reduce(controller.reduce, session);
const start = () => dismiss(controller.init());

it('the best route mends the program, ends World 6 and opens the Last Page', () => {
  expect(book.solution).toHaveLength(book.par);
  const arrived = dismiss(study.solution.reduce(controller.reduce, dismiss(controller.resume({ stage: 'study', story: storyEngine.init(content) }))));
  expect(arrived.world.stage).toBe('program');
  const solved = book.solution.reduce(controller.reduce, arrived);
  expect(solved.queue[0]).toMatchObject({ cutscene: 'program.end' });
  expect(solved.story.quests['caves.program']).toEqual({ step: 1, done: true });
  const beats = content.cutscenes.find(item => item.id === 'program.end')!.beats;
  expect(beats.at(-1)).toMatchObject({ line: { text: 'End of World 6.' } });
  expect(dismiss(solved).world.stage).toBe('last-page');
});

it('leaves a program that runs: names agree and the braces close', () => {
  const goal = book.goals[0]!;
  if (goal.type !== 'transform') throw new Error('Expected a text goal');
  const shown: unknown[] = [];
  const run = new Function('read', 'show', 'log', goal.targetLines.join('\n'));
  run((name: string) => [name, 'word'], (_page: string, found: unknown) => shown.push(found), () => {});
  expect(shown).toEqual([['ink', 'word'], ['map', 'word'], ['key', 'word'], ['lamp', 'word']]);
  const broken = new Function('read', 'show', 'log', book.startLines.join('\n'));
  expect(() => broken(() => ['word'], () => {}, () => {})).toThrow('LIMIT');
});

it('takes the new commands here and not one stage earlier', () => {
  for (const command of ['>', 'gU', 'J', '<C-a>', ':s']) {
    expect(PROGRAM_COMMANDS).toContain(command);
    expect(STUDY_COMMANDS as readonly string[]).not.toContain(command);
  }
  expect(keys(start(), '2j>>').world.script?.engine.lines[2]).toBe('  const limit = 99;');
  expect(keys(start(), '2jgUU').world.script?.engine.lines[2]).toBe('CONST LIMIT = 99;');
});
