import type { Key } from '@escape/engine';
import type { StoryContent, StoryEffect, StoryEngine, StoryState, StoryStepResult } from '@escape/story';
import { heartsLost, recordBest, type Progress } from './progress.js';
import { stagePar } from './stageScoring.js';
import type { Legend, Stage, WorldEffect, WorldEvent, WorldSim, WorldState } from '@escape/world';

type PresentationEffect = Extract<StoryEffect, { type: 'dialogue' | 'cutscene' | 'teach' | 'ending' }>;
export type Presentation = PresentationEffect & { readonly index: number };
export interface Session {
  readonly clearCard?: boolean;
  readonly clearAccepted?: boolean;
  readonly stageEntry: Progress;
  readonly deferredEffects: readonly WorldEffect[];
  readonly keys: number;
  /** Keys typed into a text stage's script, from the solve that cleared it: its score. */
  readonly clearedKeys?: number;
  readonly world: WorldState;
  readonly story: StoryState;
  /**
   * The story as it was when the world stored its current checkpoint (stage entry, `:w`, a
   * checkpointing effect batch). A death retry or `:e!` restores both together, so story flags
   * can never outlive the world state they describe (BITACORA E-5, G-5, H-1).
   */
  readonly storyCheckpoint: StoryState;
  readonly queue: readonly Presentation[];
  readonly lastEvents: readonly WorldEvent[];
}
export interface SessionStage { readonly stage: Stage; readonly legend: Legend }
export interface SessionDependencies {
  readonly stages?: readonly SessionStage[];
  readonly sim: WorldSim;
  readonly storyEngine: StoryEngine;
  readonly stage: Stage;
  readonly legend: Legend;
  readonly content: StoryContent;
}
export const LEARNED_COMMANDS = ['h', 'j', 'k', 'l'] as const;
export const LOWLANDS_COMMANDS = [...LEARNED_COMMANDS, 'w', 'b', 'e', '0', '$'] as const;
export const QUARRY_COMMANDS = [...LOWLANDS_COMMANDS, 'x', 'r', 'dd', 'u', '<C-r>', '.'] as const;
export const WORDWOOD_COMMANDS = [...QUARRY_COMMANDS, 'f', 't', ';', ','] as const;
export const GLADES_COMMANDS = [...WORDWOOD_COMMANDS, '{', '}', 'gg', 'G'] as const;
export const GATES_COMMANDS = [...GLADES_COMMANDS, '%', '<C-d>', '<C-u>'] as const;
export const PORT_COMMANDS = [...GATES_COMMANDS, 'd'] as const;
export const WAREHOUSE_COMMANDS = [...PORT_COMMANDS, 'y', 'p'] as const;
export const CUSTOMS_COMMANDS = [...WAREHOUSE_COMMANDS, '"'] as const;
export const COUNTER_COMMANDS = CUSTOMS_COMMANDS;
export const STACKS_COMMANDS = [...COUNTER_COMMANDS, 'iw', 'aw'] as const;
export const READING_COMMANDS = [...STACKS_COMMANDS, 'i(', 'a(', 'ib', 'ab'] as const;
export const ARCHIVE_COMMANDS = [...READING_COMMANDS, 'ip', 'ap', 'P', 'yy'] as const;
export const NOTARY_COMMANDS = [...ARCHIVE_COMMANDS, 'i[', 'a[', 'i{', 'a{', 'iB', 'aB', 'it', 'at'] as const;
/** Taught in the ledger (2-4) only; the field stages before it must not learn them early. */
export const MOUTH_COMMANDS = [...NOTARY_COMMANDS, '/', '?', 'n', 'N'] as const;
export const GALLERY_COMMANDS = [...MOUTH_COMMANDS, '*', '#'] as const;
export const MARKED_COMMANDS = [...GALLERY_COMMANDS, 'm', '`', "'"] as const;
export const LABYRINTH_COMMANDS = MARKED_COMMANDS;
/** Taught on paper, in the written exercises after the Lighthouse, the Canopy and the Counter: every text after them takes these. */
const PAPER_WORDS = ['^', 'W', 'B', 'E'] as const;
const PAPER_FINDS = [...PAPER_WORDS, 'F', 'T'] as const;
/** Taught in the lamp log (1-3): the fields after it do not take typing. */
export const LOG_COMMANDS = [...LOWLANDS_COMMANDS, ...PAPER_WORDS, 'i', 'A', 'I', '<Esc>', ':w'] as const;
export const LEDGER_COMMANDS = [...QUARRY_COMMANDS, ...PAPER_WORDS, 'o', 'D', 'i', 'a', 'A', 'I', '<Esc>', ':w'] as const;
export const MANIFEST_COMMANDS = [...GATES_COMMANDS, ...PAPER_FINDS, 'o', 'D', 'i', 'a', 'A', 'I', '<Esc>', ':w'] as const;
export const HARBOUR_COMMANDS = [...COUNTER_COMMANDS, ...PAPER_FINDS, 'o', 'O', 'D', 'i', 'a', 'A', 'I', '<Esc>', 'c', 'C', 'P', 'yy', ':w'] as const;
export const CONTRACT_COMMANDS = [...HARBOUR_COMMANDS, 'iw', 'aw', 'i(', 'a(', 'ib', 'ab', 'ip', 'ap', 'i[', 'a[', 'i{', 'a{', 'iB', 'aB', 'it', 'at', 'i"', 'a"', "i'", "a'"] as const;
export const STUDY_COMMANDS = [...CONTRACT_COMMANDS, '/', '?', 'n', 'N', '*', '#', 'm', '`', "'", 'v', 'V', '<C-v>'] as const;
export const PROGRAM_COMMANDS = [...STUDY_COMMANDS, '>', '<', 'gU', 'gu', '~', 'J', '<C-a>', '<C-x>', ':s'] as const;
export const ROLL_COMMANDS = [...PROGRAM_COMMANDS, 'q', '@'] as const;
/** The only field that takes typing: the player's own row is written there. */
export const LAST_PAGE_COMMANDS = [...LABYRINTH_COMMANDS, 'i', 'a', 'A', 'I', 'o', 'D', '<Esc>', 'c', 'C', 'i"', 'a"'] as const;
const WORLD_COMMANDS: Partial<Record<Stage['world'], readonly string[]>> = {
  margin: LEARNED_COMMANDS, lowlands: LOWLANDS_COMMANDS, quarry: QUARRY_COMMANDS, wordwood: WORDWOOD_COMMANDS,
  'copper-port': PORT_COMMANDS,
};
const STAGE_COMMANDS: Readonly<Record<string, readonly string[]>> = { 'last-page': LAST_PAGE_COMMANDS, roll: ROLL_COMMANDS, program: PROGRAM_COMMANDS, study: STUDY_COMMANDS, labyrinth: LABYRINTH_COMMANDS, marked: MARKED_COMMANDS, gallery: GALLERY_COMMANDS, mouth: MOUTH_COMMANDS, contract: CONTRACT_COMMANDS, notary: NOTARY_COMMANDS, archive: ARCHIVE_COMMANDS, reading: READING_COMMANDS, stacks: STACKS_COMMANDS, harbour: HARBOUR_COMMANDS, counter: COUNTER_COMMANDS, customs: CUSTOMS_COMMANDS, warehouse: WAREHOUSE_COMMANDS, manifest: MANIFEST_COMMANDS, ledger: LEDGER_COMMANDS, log: LOG_COMMANDS, glades: GLADES_COMMANDS, gates: GATES_COMMANDS };
const MAX_EFFECT_ROUNDS = 32;

export function resultData(session: Session) {
  return { keys: session.keys, turns: session.world.turn, hearts: session.world.hearts };
}

/** The commands a stage accepts: its own list if it has one, else its world's. */
export function stageCommands(stage: Stage): readonly string[] {
  return STAGE_COMMANDS[stage.id] ?? WORLD_COMMANDS[stage.world] ?? LEARNED_COMMANDS;
}
/** The engine's refusal names the command last: "Command not available yet: /". */
const NOT_ALLOWED_PREFIX = 'Command not available yet: ';
/** The Lamp Log, at the end of the Lowlands, teaches `:w`: until then it is a key for later. */
const WORLDS_BEFORE_SAVING: readonly string[] = ['margin', 'lowlands'];
const MAPS_ARE_NOT_SAVED = 'Only a page can be saved. On a map, :e! takes you back.';
/**
 * A command the player has learned but this stage switches off (its allowedCommands leave it out) is not "not
 * available yet": it is off here. Anything else the engine refused keeps the engine's words.
 */
export function offHere(event: WorldEvent, stage: Stage): WorldEvent {
  if (event.type !== 'engine-error' || event.error.code !== 'not-allowed' || stage.allowedCommands === undefined) return event;
  const command = event.error.message.startsWith(NOT_ALLOWED_PREFIX) ? event.error.message.slice(NOT_ALLOWED_PREFIX.length) : '';
  if (command === ':w' && !WORLDS_BEFORE_SAVING.includes(stage.world)) return { ...event, error: { ...event.error, message: MAPS_ARE_NOT_SAVED } };
  if (!stageCommands(stage).includes(command) || stage.allowedCommands.includes(command)) return event;
  return { ...event, error: { ...event.error, message: `${command} does nothing here.` } };
}
/** The only bridge between the two pure engines. No Vim behaviour lives here. */
export function createSession({ sim, storyEngine, stage, legend, content, stages = [{ stage, legend }] }: SessionDependencies) {
  function entry(id: string): SessionStage {
    const found = stages.find(item => item.stage.id === id);
    if (!found) throw new Error(`Missing session stage ${id}`);
    return found;
  }
  function options(story: StoryState, current: Stage) {
    return { learnedCommands: [...stageCommands(current), ':w'], flags: story.flags };
  }
  function transition(session: Session): Session {
    if (session.world.status !== 'cleared' || (session.queue.length > 0 && session.queue[0]?.type !== 'ending')) return session;
    // The ending is not a result: no clear card comes between the last picture and it.
    if (!session.clearAccepted && session.queue[0]?.type !== 'ending') return { ...session, clearCard: true };
    const following = stages[stages.findIndex(item => item.stage.id === session.world.stage) + 1];
    if (!following) return session;
    const entered = enter(following, session.story, session.keys);
    return { ...entered, stageEntry: { ...entered.stageEntry, ...(session.stageEntry.best ? { best: session.stageEntry.best } : {}) } };
  }

  function settle(session: Session, initial: StoryStepResult): Session {
    let next = session;
    let result = initial;
    for (let round = 0; round < MAX_EFFECT_ROUNDS; round += 1) {
      const effects: WorldEffect[] = [];
      const queue = [...next.queue];
      const flags = { ...next.world.flags };
      for (const effect of result.effects) {
        switch (effect.type) {
          case 'world':
            const delayed = effect.effects.filter(inner => inner.type === 'hit' && queue.length > 0);
            next = { ...next, deferredEffects: [...next.deferredEffects, ...delayed] };
            effects.push(...effect.effects.filter(inner => !delayed.includes(inner)));
            for (const inner of effect.effects) {
              if (inner.type === 'set-flag') flags[inner.flag] = inner.value;
            }
            break;
          case 'set-flag':
            // Incoming flag-set events are already reflected in the world. Comparing the
            // projected batch also preserves ordered toggles produced by story reactions.
            if (flags[effect.flag] !== effect.value) effects.push(effect);
            flags[effect.flag] = effect.value;
            break;
          case 'dialogue': case 'cutscene': case 'teach': case 'ending':
            queue.push({ ...effect, index: 0 });
            break;
        }
      }
      next = { ...next, story: result.state, queue };
      if (effects.length === 0) return next;
      if (next.world.status === 'dead') return { ...next, deferredEffects: [...next.deferredEffects, ...effects] };
      const current = entry(next.world.stage);
      const applied = sim.apply(next.world, effects, current.stage, current.legend);
      next = { ...next, world: applied.state, lastEvents: [...next.lastEvents, ...applied.events] };
      if (applied.events.length === 0) return next;
      result = storyEngine.onEvents(next.story, applied.events, content);
    }
    throw new Error(`Story/world effect loop exceeded ${MAX_EFFECT_ROUNDS} rounds in ${session.world.stage}`);
  }

  function saveOnStageEntry(session: Session): Session {
    return { ...session, stageEntry: { stage: session.world.stage, story: session.story } };
  }

  function enter(current: SessionStage, incoming: StoryState, keys = 0, showIntro = true): Session {
    const intro = `${current.stage.id}.intro`;
    const seen = `${current.stage.id}.intro-seen`;
    const introType = content.cutscenes.some(item => item.id === intro) ? 'cutscene' : 'dialogue';
    const show = showIntro && !incoming.flags[seen] && (introType === 'cutscene' || content.dialogues.some(dialogue => dialogue.id === intro));
    const opening = storyEngine.apply(incoming, show ? [{ type: 'set-flag', flag: seen, value: true }] : [], content);
    const story = opening.state;
    const session: Session = {
      stageEntry: { stage: current.stage.id, story },
      keys, deferredEffects: [], world: sim.init(current.stage, current.legend, options(story, current.stage)),
      story, storyCheckpoint: story, lastEvents: [], queue: !show ? [] : introType === 'cutscene' ? [{ type: 'cutscene', cutscene: intro, index: 0 }] : [{ type: 'dialogue', dialogue: intro, index: 0 }],
    };
    const settled = settle(session, opening);
    const ready = saveOnStageEntry({ ...settled, storyCheckpoint: settled.story });
    // Lessons and the finale reveal replay from entry on Continue, so an
    // interrupted introduction cannot skip its teaching or terminal beat.
    return show && (current.stage.type === 'text' || introType === 'cutscene') ? { ...ready,
      stageEntry: { ...ready.stageEntry, story: { ...ready.stageEntry.story,
        flags: { ...ready.stageEntry.story.flags, [seen]: false } } } } : ready;
  }
  function init(showIntro = true): Session {
    return enter(entry(stage.id), storyEngine.init(content), 0, showIntro);
  }
  function resume(progress: Progress): Session {
    const session = enter(entry(progress.stage), progress.story);
    return { ...session, stageEntry: { ...session.stageEntry, ...(progress.best ? { best: progress.best } : {}) } };
  }

  function presentEnd(session: Session): Session {
    const end = `${session.world.stage}.end`;
    if (session.lastEvents.some(event => event.type === 'stage-cleared')
      && content.dialogues.some(dialogue => dialogue.id === end)
      && !session.queue.some(item => item.type === 'dialogue' && item.dialogue === end)) {
      return { ...session, queue: [...session.queue, { type: 'dialogue', dialogue: end, index: 0 }] };
    }
    return session;
  }

  function advance(session: Session): Session {
    const current = session.queue[0];
    if (!current) return session;
    let length = 1;
    let then: readonly StoryEffect[] = [];
    if (current.type === 'dialogue') {
      const dialogue = content.dialogues.find(item => item.id === current.dialogue);
      if (!dialogue) throw new Error(`Missing dialogue ${current.dialogue}`);
      length = dialogue.lines.length;
      then = dialogue.then;
    } else if (current.type === 'cutscene') {
      const cutscene = content.cutscenes.find(item => item.id === current.cutscene);
      if (!cutscene) throw new Error(`Missing cutscene ${current.cutscene}`);
      length = cutscene.beats.length;
      then = cutscene.then;
    }
    if (current.index + 1 < length) {
      return { ...session, queue: [{ ...current, index: current.index + 1 }, ...session.queue.slice(1)] };
    }
    let next: Session = { ...session, queue: session.queue.slice(1), lastEvents: [] };
    // A narrated hit resolves after its lines; a clear queued first wins the race.
    if (next.queue.length === 0 && next.deferredEffects.length > 0) {
      const stageEntry = entry(next.world.stage);
      const applied = sim.apply(next.world, next.deferredEffects, stageEntry.stage, stageEntry.legend);
      next = settle({ ...next, deferredEffects: [], world: applied.state, lastEvents: applied.events },
        storyEngine.onEvents(next.story, applied.events, content));
    }
    if (current.type === 'teach') return transition(settle(next, storyEngine.learn(next.story, current.skill, content)));
    return transition(presentEnd(settle(next, storyEngine.apply(next.story, then, content))));
  }

  /**
   * World and story back to the last checkpoint, together. The world's flags are re-synced from
   * the restored story (a `:w` on the turn a trigger fired stores the world before the story has
   * answered), as a flag-only batch, which never stores a checkpoint.
   */
  function restoreCheckpoint(session: Session): Session {
    const restored = sim.restore(session.world);
    // Learned skills are Vim progress, not stage progress: they survive a restore.
    const story = { ...session.storyCheckpoint, learnedSkills: session.story.learnedSkills };
    const current = entry(restored.state.stage);
    const names = new Set([...Object.keys(story.flags), ...Object.keys(restored.state.flags)]);
    const sync: WorldEffect[] = [...names].flatMap(flag => (story.flags[flag] ?? false) === (restored.state.flags[flag] ?? false)
      ? [] : [{ type: 'set-flag' as const, flag, value: story.flags[flag] ?? false }]);
    const synced = sync.length === 0 ? restored : sim.apply(restored.state, sync, current.stage, current.legend);
    return { ...session, story, world: synced.state, lastEvents: restored.events };
  }

  /** Keep the story snapshot in step with the world's checkpoint. */
  function track(before: Session, after: Session): Session {
    if (after.world.stage !== before.world.stage || after.world.checkpoint === before.world.checkpoint) return after;
    return { ...after, storyCheckpoint: after.story };
  }

  function reduce(session: Session, key: Key): Session {
    let next = track(session, step(session, key));
    if (next === session) return session;
    if (next.world.status === 'cleared' && session.world.status !== 'cleared') {
      const current = entry(next.world.stage).stage;
      const solved = next.lastEvents.find(event => event.type === 'script-solved');
      const keys = solved?.type === 'script-solved' ? solved.keys : undefined;
      if (current.type === 'text' && keys === undefined) return next;
      const count = current.type === 'text' ? keys ?? 0 : next.world.turn;
      const best = recordBest(next.stageEntry.best, current.id, count, stagePar(current), heartsLost(current, next.world.hearts));
      next = { ...next, ...(current.type === 'text' ? { clearedKeys: count } : {}), stageEntry: { ...next.stageEntry, best } };
    }
    return next;
  }

  function step(session: Session, key: Key): Session {
    if (session.clearCard) {
      if (key === 'r') {
        const story = { ...session.stageEntry.story, learnedSkills: session.story.learnedSkills };
        const replay = enter(entry(session.world.stage), story, session.keys, false);
        return { ...replay, stageEntry: { ...session.stageEntry, story },
          lastEvents: [{ type: 'checkpoint-restored' }] };
      }
      return key === '<CR>' ? transition({ ...session, clearCard: false, clearAccepted: true, lastEvents: [] }) : session;
    }
    if (session.world.status === 'dead') {
      // Effects deferred in the dying turn belong to reactions the restored story has not fired
      // yet: drop them, or they would land twice (S-1 review).
      const next = { ...restoreCheckpoint(session), deferredEffects: [] };
      return transition(settle(next, storyEngine.onEvents(next.story, next.lastEvents, content)));
    }
    if (session.queue.length > 0) {
      return key === '<CR>' || key === '<Space>' || key === ' ' ? advance(session) : session;
    }
    if (session.world.status === 'cleared') return key === '<CR>' ? init() : session;
    const current = entry(session.world.stage);
    // Text stages cannot strand the player outside their editor. Restart only this
    // attempt, preserving story and the stage-entry save used by Continue.
    const activeEngine = session.world.script?.engine ?? session.world.engine;
    if (current.stage.type === 'text' && key === '<CR>'
      && activeEngine.mode === 'command-line' && activeEngine.commandLine === ':e!') {
      return { ...session, keys: session.keys + 1, lastEvents: [],
        world: sim.init(current.stage, current.legend, options(session.story, current.stage)) };
    }
    // :e! is the game's checkpoint restore; Vim parsing up to Enter stays in the engine.
    if (key === '<CR>' && session.world.script === null
      && session.world.engine.mode === 'command-line' && session.world.engine.commandLine === ':e!') {
      const restored = restoreCheckpoint(session);
      return settle({ ...restored, keys: session.keys + 1, world: { ...restored.world, engine: { ...restored.world.engine, scroll: 0 } } },
        storyEngine.onEvents(restored.story, restored.lastEvents, content));
    }
    // The engine gates the completed operator, but register selection is a prefix.
    // Gate only the prefix here; quoted find/replace targets remain ordinary data.
    if (!session.world.script && key === '"' && session.world.engine.mode === 'normal'
      && /^\d*$/.test(session.world.engine.pendingKeys.join('')) && !stageCommands(current.stage).includes('"')) {
      return { ...session, keys: session.keys + 1,
        world: { ...session.world, pending: null, engine: { ...session.world.engine, pendingKeys: [] } },
        lastEvents: [{ type: 'engine-error', error: { code: 'not-allowed', message: 'Registers are not available here yet.' } }] };
    }
    const stepped = sim.step(session.world, key, current.stage, current.legend, options(session.story, current.stage));
    const world = current.stage.type === 'text' && stepped.state.status === 'playing' && stepped.state.script === null
      ? sim.init(current.stage, current.legend, options(session.story, current.stage)) : stepped.state;
    // Failed find/matching-bracket motions currently emit neither a CommandRecord nor an engine
    // error. Give that completed, unchanged attempt visual feedback only: no
    // turn, cursor, or Vim state is changed, and Escape remains a quiet cancel.
    const findAttempt = /[ft]$/.test(session.world.engine.pendingKeys.join(''))
      || key === ';' || key === ',' || key === '%';
    const failedFind = session.world.script === null && session.world.engine.mode === 'normal' && findAttempt && key !== '<Esc>'
      && stepped.events.length === 0 && world.engine.pendingKeys.length === 0
      && world.engine.cursor.line === session.world.engine.cursor.line
      && world.engine.cursor.col === session.world.engine.cursor.col;
    const events: readonly WorldEvent[] = failedFind
      ? [{ type: 'bump', reason: 'edge', at: world.engine.cursor }] : stepped.events.map(event => offHere(event, current.stage));
    // Rejected commands and unfinished keys cannot change story conditions.
    if (stepped.events.every(event => event.type === 'bump' || event.type === 'engine-error')) return { ...session, keys: session.keys + 1, world, lastEvents: events };
    // Only these events can change a StoryCondition; movement and row hints cannot.
    const storyEvents = stepped.events.filter(event => ['trigger-fired', 'flag-set', 'stage-cleared', 'script-solved'].includes(event.type));
    const updated = { ...session, keys: session.keys + 1, world, lastEvents: events };
    const next = storyEvents.length === 0 ? updated
      : settle(updated, storyEngine.onEvents(session.story, storyEvents, content));
    return transition(presentEnd(next));
  }
  function startAt(stageId: string, story: StoryState): Session {
    return enter(entry(stageId), story);
  }
  /**
   * The save of the stage behind a clear card, so clearing a stage opens the next one even if the
   * player leaves from the card. Its introduction has not been shown yet, so it stays unseen.
   */
  function nextEntry(session: Session): Progress | null {
    if (!session.clearCard) return null;
    const { stageEntry } = transition({ ...session, clearCard: false, clearAccepted: true, lastEvents: [] });
    if (stageEntry.stage === session.world.stage) return null;
    const seen = `${stageEntry.stage}.intro-seen`;
    return { ...stageEntry, story: { ...stageEntry.story,
      flags: { ...stageEntry.story.flags, [seen]: session.story.flags[seen] ?? false } } };
  }
  return { init, resume, startAt, reduce, nextEntry };
}
