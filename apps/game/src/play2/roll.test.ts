import { expect, it } from 'vitest';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim } from '@escape/world';
import { content, roll, rollLegend, stages } from './content.js';
import { createSession, PROGRAM_COMMANDS, ROLL_COMMANDS, type Session } from './session.js';
import { modeLine } from './script/Sheet.js';

const controller = createSession({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content, stages, stage: roll, legend: rollLegend });
const book = roll.scripts[0]!;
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

it('one recorded row and one repeat finish the list, end World 6 and open the Last Page', () => {
  expect(book.solution).toHaveLength(book.par);
  const solved = book.solution.reduce(controller.reduce, start());
  expect(solved.queue[0]).toMatchObject({ cutscene: 'roll.end' });
  const beats = content.cutscenes.find(item => item.id === 'roll.end')!.beats;
  expect(beats.at(-1)).toMatchObject({ line: { text: 'End of World 6.' } });
  expect(dismiss(solved).world.stage).toBe('last-page');
});

it('leaves a list the program can read', () => {
  const goal = book.goals[0]!;
  if (goal.type !== 'transform') throw new Error('Expected a text goal');
  let read: unknown;
  new Function('recover', goal.targetLines.join('\n'))((lost: unknown) => { read = lost; });
  expect(read).toEqual({ ink: 12, map: 40, key: 7, lamp: 31, rope: 18, salt: 5, tide: 22, moth: 9 });
  expect(() => new Function('recover', book.startLines.join('\n'))).toThrow();
});

it('says that keys are being kept, and one u takes a whole run back', () => {
  const recording = keys(start(), '3jqaI"');
  expect(modeLine(recording.world.script!.engine)).toBe('-- INSERT --recording @a');
  const recorded = keys(recording, '<Esc>ea":<Esc>A,<Esc>jq');
  expect(modeLine(recorded.world.script!.engine)).toBe('');
  const ran = keys(recorded, '3@a');
  expect(ran.world.script?.engine.lines.slice(4, 7)).toEqual(['"map": 40,', '"key": 7,', '"lamp": 31,']);
  expect(keys(ran, 'u').world.script?.engine.lines.slice(3, 7)).toEqual(['"ink": 12,', 'map 40', 'key 7', 'lamp 31']);
});

it('teaches q and @ here and not one stage earlier', () => {
  for (const command of ['q', '@']) {
    expect(ROLL_COMMANDS).toContain(command);
    expect(PROGRAM_COMMANDS as readonly string[]).not.toContain(command);
  }
});
