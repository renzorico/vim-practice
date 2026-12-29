import { expect, it } from 'vitest';
import { DAILY_KEY } from '../../drills/daily.js';
import { DRILLS_KEY } from '../../drills/store.js';
import { stages } from '../content.js';
import { PROGRESS_KEY, type ProgressStorage } from '../progress.js';
import { stageStart } from '../trial.js';
import { loadSaveFile, readSaveFile, writeSaveFile } from './saveFile.js';

const ids = stages.map(({ stage }) => stage.id);
const progress = JSON.stringify({ stage: 'log', story: stageStart('log') });
function store(first: Record<string, string>, refuse?: string): { values: Map<string, string>; storage: () => ProgressStorage } {
  const values = new Map(Object.entries(first));
  let refused = false;
  return { values, storage: () => ({ getItem: key => values.get(key) ?? null, removeItem: key => { values.delete(key); },
    setItem: (key, value) => { if (key === refuse && !refused) { refused = true; throw new Error('full'); } values.set(key, value); } }) };
}

it('carries a whole game from one browser to another, and nothing else', () => {
  const here = store({ [PROGRESS_KEY]: progress, [DRILLS_KEY]: '{"mastery":{},"seeds":{"edit.x":3}}', 'unsaved.sound.v1': 'off', other: 'site' });
  const file = readSaveFile(writeSaveFile(here.storage)!, ids)!;
  expect(file.progress.stage).toBe('log');
  const there = store({ [PROGRESS_KEY]: 'old', 'unsaved.daily.v1': '{}', 'unsaved.sound.v1': 'on' });
  expect(loadSaveFile(there.storage, file)).toBe(true);
  expect(Object.fromEntries(there.values)).toEqual({ [PROGRESS_KEY]: progress, [DRILLS_KEY]: '{"mastery":{},"seeds":{"edit.x":3}}', 'unsaved.sound.v1': 'on' });
});

it('has nothing to save before there is a game, and takes no file that is not one', () => {
  expect(writeSaveFile(store({ [DRILLS_KEY]: '{}' }).storage)).toBeNull();
  for (const text of ['', 'hello', '{}', JSON.stringify({ game: 'unsaved', version: 1, data: {} }), JSON.stringify({ game: 'unsaved', version: 1, data: { [PROGRESS_KEY]: '{"stage":"nowhere"}' } })]) {
    expect(readSaveFile(text, ids)).toBeNull();
  }
});

it('leaves the game here as it was when the browser refuses a part of the new one', () => {
  const file = readSaveFile(JSON.stringify({ game: 'unsaved', version: 1, data: { [PROGRESS_KEY]: progress, [DRILLS_KEY]: '{"mastery":{},"seeds":{}}', evil: 'x' } }), ids)!;
  expect(file.data).not.toHaveProperty('evil');
  const here = store({ [PROGRESS_KEY]: 'mine' }, DRILLS_KEY);
  expect(loadSaveFile(here.storage, file)).toBe(false);
  expect(Object.fromEntries(here.values)).toEqual({ [PROGRESS_KEY]: 'mine' });
});

it('takes no file with a part that cannot be read', () => {
  for (const part of [DRILLS_KEY, DAILY_KEY]) for (const value of ['not json', '[]', '{"a":1}']) {
    expect(readSaveFile(JSON.stringify({ game: 'unsaved', version: 1, data: { [PROGRESS_KEY]: progress, [part]: value } }), ids), `${part} ${value}`).toBeNull();
  }
});

it('puts the old game back into a store with no room to spare', () => {
  const values = new Map<string, string>([[PROGRESS_KEY, 'p'.repeat(progress.length + 400)]]);
  const room = progress.length + 420;
  const storage = (): ProgressStorage => ({ getItem: key => values.get(key) ?? null, removeItem: key => { values.delete(key); },
    setItem: (key, value) => {
      const others = [...values].reduce((sum, [name, held]) => sum + (name === key ? 0 : held.length), 0);
      if (others + value.length > room) throw new Error('full');
      values.set(key, value);
    } });
  const seeds = Object.fromEntries(Array.from({ length: 20 }, (_, index) => [`skill-${index}`, 1]));
  const days = JSON.stringify(Object.fromEntries(Array.from({ length: 9 }, (_, index) => [`2026-12-0${index + 1}`, { world: 'jetty', results: ['clean'], seconds: 1 }])));
  const file = readSaveFile(JSON.stringify({ game: 'unsaved', version: 1, data: { [PROGRESS_KEY]: progress, [DRILLS_KEY]: JSON.stringify({ mastery: {}, seeds }), [DAILY_KEY]: days } }), ids)!;
  const before = new Map(values);
  expect(loadSaveFile(storage, file)).toBe(false);
  expect(values).toEqual(before);
});
