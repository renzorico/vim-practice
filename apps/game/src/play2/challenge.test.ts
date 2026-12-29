/**
 * Challenge rules for redesigned stages (docs/audit/2026-11-26-challenge-audit.md). A stage joins REDESIGNED once its
 * par route needs every key it teaches: a player can't clear it while skipping the lesson.
 */
import { describe, expect, it } from 'vitest';
import { content, stages } from './content.js';
import { introducedAt, REFERENCE_ONLY } from './introducedAt.js';
import { stageCommands } from './session.js';
import { commandsIn } from './audit/commandsIn.js';
import { solvedAt } from './audit/solvedAt.js';

// Some keys tie with another one-turn command, so the par route uses them but turns cannot force them: the Shaft's `.`
// (retyping `4dd`), the Canopy's `;` (`t@`), the Glades' `{ } gg` (a counted `G`), the Gates' counted scrolls (`N%`).
const REDESIGNED: readonly string[] = ['margin', 'lowlands', 'lighthouse', 'quarry-road', 'cut', 'shaft', 'canopy', 'glades', 'gates', 'jetty', 'warehouse', 'customs', 'stacks', 'reading', 'archive', 'notary', 'mouth', 'gallery', 'marked'];

describe.each(REDESIGNED)('%s', id => {
  const entry = stages.find(item => item.stage.id === id);
  if (entry === undefined) throw new Error(`No stage ${id}`);
  const { stage } = entry;
  const commands = stageCommands(stage);
  // Aliases (`ib` for `i(`, `iB` for `i{`) are the same lesson: the route need not type both spellings.
  const taught = Object.entries(introducedAt).filter(([key, at]) => at === id && commands.includes(key) && !REFERENCE_ONLY.has(key)).map(([key]) => key);

  it('teaches at least one key', () => {
    expect(taught.length).toBeGreaterThan(0);
  });
  it('needs every key it teaches on its par route', () => {
    const used = commandsIn(stage.solution, new Set(commands));
    expect(taught.filter(key => !used.includes(key))).toEqual([]);
  });
});

// The Last Page teaches `:w`, an Ex command outside the stage's command list, so the rule above can't see it. Its clear
// rule needs the story beats instead: the question typed on the emptied page sets last.asked, and `saved` only holds after `:w`.
describe('last-page', () => {
  const entry = stages.find(item => item.stage.id === 'last-page');
  if (entry === undefined) throw new Error('No stage last-page');
  const { stage } = entry;

  it('clears only on the question, with a capital or without, and a write', () => {
    expect(stage.clear).toEqual([{ type: 'flag', flag: 'last.asked' }, { type: 'saved' }]);
    const asked = content.reactions.filter(reaction => reaction.then.some(effect => effect.type === 'set-flag' && effect.flag === 'last.asked'));
    expect(asked).toHaveLength(2);
    for (const { when } of asked) {
      if (when.type !== 'trigger') throw new Error('The question is a trigger');
      expect(stage.triggers.find(trigger => trigger.id === when.trigger)).toMatchObject({ onlyIf: 'last.gone' });
    }
  });
  it('writes with `:w` on its par route', () => {
    expect(stage.solution.join('')).toContain(':w<CR>');
  });
});

// Text stages are scored in keys inside their script. Par is the best route found (span cuts and a golfing review),
// not a proven optimum. The Study's `V` ties `dd` and its `v` (`vjd`) ties `d4w`; the Manifest teaches nothing new.
const TEXT_STAGES: readonly string[] = ['log', 'ledger', 'manifest', 'harbour', 'contract', 'study', 'program', 'roll'];
// Best routes found so far, with the three keys that save: par may only go down from here.
const TEXT_BEST: Readonly<Record<string, number>> = { log: 47, ledger: 55, manifest: 56, harbour: 93, contract: 157, study: 33, program: 30, roll: 23 };

describe.each(TEXT_STAGES)('%s script', id => {
  const entry = stages.find(item => item.stage.id === id);
  if (entry === undefined) throw new Error(`No stage ${id}`);
  const { stage } = entry;
  const commands = stageCommands(stage);
  const script = stage.scripts[0];
  if (script === undefined) throw new Error(`No script in ${id}`);
  const taught = Object.entries(introducedAt).filter(([key, at]) => at === id && commands.includes(key) && !REFERENCE_ONLY.has(key)).map(([key]) => key);

  it('solves in exactly par keys, no more than the best route found', () => {
    expect(script.par).toBeLessThanOrEqual(TEXT_BEST[id] ?? 0);
    expect(script.solution).toHaveLength(script.par);
    expect(solvedAt(script, script.solution, script.allowedCommands ?? commands)).toBe(script.par);
  });
  it('needs every key it teaches on its par route', () => {
    const used = commandsIn(script.solution, new Set(commands));
    expect(taught.filter(key => !used.includes(key))).toEqual([]);
  });
});

// Audit step 2: the talks each stage's story sends the player to (its objectives name them, by name or by role) must
// happen on the par route, so the clear rule carries the beat. Listed by hand, not guessed from names; every field stage
// is listed, so a new one has to decide. Talks not listed stay optional (Pell and Bram, the gull, Kit, Fern, the Clerk).
const REQUIRED_TALKS: Readonly<Record<string, readonly string[]>> = {
  margin: ['margin.talk-elder', 'margin.talk-mira'], lowlands: ['lowlands.talk-wren', 'lowlands.talk-note'],
  lighthouse: ['lighthouse.talk-lamplighter'], 'quarry-road': [], cut: ['cut.talk-dot'], shaft: ['shaft.talk-mason'],
  canopy: ['canopy.talk-lift'], glades: ['glades.talk-pilcrow', 'glades.talk-rope'], gates: ['gates.talk-shut', 'gates.talk-ope'],
  jetty: ['jetty.talk-ream'], warehouse: ['warehouse.talk-ream'], customs: ['customs.talk-tare'], counter: [],
  stacks: ['stacks.talk-quire'], reading: ['reading.talk-folio'], archive: [], notary: [], mouth: ['mouth.talk-echo'],
  gallery: [], marked: ['marked.talk-echo'], labyrinth: [], 'last-page': [],
};
describe('story beats on the par route', async () => {
  const { createEngine } = await import('@escape/engine');
  const { createStoryEngine } = await import('@escape/story');
  const { createWorldSim } = await import('@escape/world');
  const { createSession } = await import('./session.js');
  const fieldStages = stages.filter(entry => entry.stage.type !== 'text');
  it('lists every field stage', () => {
    expect(Object.keys(REQUIRED_TALKS).sort()).toEqual(fieldStages.map(entry => entry.stage.id).sort());
  });
  it.each(fieldStages.map(entry => entry.stage.id))('%s', id => {
    const index = stages.findIndex(entry => entry.stage.id === id);
    const { stage, legend } = stages[index]!;
    const required = REQUIRED_TALKS[id] ?? [];
    for (const trigger of required) expect(stage.triggers.some(item => item.id === trigger && item.on === 'interact'), trigger).toBe(true);
    const controller = createSession({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content,
      stage, legend, stages: stages.slice(0, index + 1) });
    const seen = new Set<string>();
    let session = controller.init();
    const settle = () => {
      for (let count = 0; session.queue.length && !session.clearCard && count < 200; count++) {
        for (const item of session.queue) if (item.type === 'dialogue') seen.add(item.dialogue);
        session = controller.reduce(session, '<CR>');
      }
    };
    settle();
    for (const key of stage.solution) { session = controller.reduce(session, key); settle(); }
    for (const trigger of required) {
      const dialogues = content.reactions.filter(reaction => reaction.when.type === 'trigger' && reaction.when.trigger === trigger)
        .flatMap(reaction => reaction.then.flatMap(effect => effect.type === 'dialogue' ? [effect.dialogue] : []));
      expect(dialogues.length, trigger).toBeGreaterThan(0);
      expect(dialogues.some(dialogue => seen.has(dialogue)), trigger).toBe(true);
    }
  });
});
