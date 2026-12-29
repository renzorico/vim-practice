import type { Entity, Legend, WorldEvent, WorldState } from '../types.js';
import { changeBuffer } from './effects.js';
import { blocked, distance } from './movement.js';
import { deleteRowEdit, offsetAt, tileAt } from './remap.js';

/** The turns an entity counts: the stage's, or its own since it was spawned. */
export const turnsLived = (entity: Entity, turn: number): number => entity.def.countFrom === 'spawn' ? turn - (entity.bornAt ?? 0) : turn;

export function actEntities(state: WorldState, legend: Legend, events: WorldEvent[]): WorldState {
  let next = state;
  // Capture ids: deletion may remap/remove later actors, but never changes their order.
  for (const id of state.entities.map((entity) => entity.id)) {
    const entity = next.entities.find((entry) => entry.id === id);
    if (entity === undefined || turnsLived(entity, next.turn) % entity.def.every !== 0) continue;
    const behaviour = entity.def.behaviour;
    if (behaviour.type === 'put') {
      const row = next.engine.lines[entity.at.line] ?? '';
      const col = entity.at.col + 1;
      const lines = [...next.engine.lines];
      lines[entity.at.line] = row.slice(0, col) + behaviour.text + row.slice(col);
      const edits = [{ start: offsetAt(next.engine.lines, { line: entity.at.line, col }),
        removed: 0, inserted: behaviour.text }];
      next = changeBuffer(next, lines, legend, events, 'entity', edits);
      continue;
    }
    if (behaviour.type === 'build') {
      const row = behaviour.rows[entity.pathIndex];
      if (row === undefined) continue;
      const lines = [...next.engine.lines];
      lines.splice(entity.at.line, 0, row);
      const edits = [{ start: offsetAt(next.engine.lines, { line: entity.at.line, col: 0 }),
        removed: 0, inserted: `${row}\n` }];
      next = changeBuffer(next, lines, legend, events, 'entity', edits);
      next = { ...next, entities: next.entities.map(entry => entry.id === id
        ? { ...entry, pathIndex: entity.pathIndex + 1 } : entry) };
      continue;
    }
    if (behaviour.type === 'unwrite') {
      const step = behaviour.path[entity.pathIndex];
      if (step === undefined) continue;
      // Past the end of the text means the row that is last by now.
      const target = { line: Math.min(step.line, next.engine.lines.length - 1) };
      const lines = next.engine.lines.filter((_, index) => index !== target.line);
      next = changeBuffer(next, lines.length === 0 ? [''] : lines, legend, events, 'entity', deleteRowEdit(next.engine.lines, target.line));
      next = { ...next, entities: next.entities.map((entry) => entry.id === id
        ? { ...entry, pathIndex: (entity.pathIndex + 1) % behaviour.path.length } : entry) };
      continue;
    }
    let moved: Entity = entity;
    const available = (at: Entity['at']): boolean => blocked(next.engine.lines, at, [], legend) === null
      && !next.entities.some((entry) => entry.id !== id && distance(entry.at, at) === 0);
    if (behaviour.type === 'patrol') {
      const at = behaviour.path[entity.pathIndex];
      if (at !== undefined && available(at)) moved = { ...entity, at, pathIndex: (entity.pathIndex + 1) % behaviour.path.length };
    } else if (behaviour.type === 'chase' || behaviour.type === 'follow') {
      if (behaviour.type !== 'follow' || distance(entity.at, next.engine.cursor) > 1) {
        const vertical = Math.sign(next.engine.cursor.line - entity.at.line);
        const horizontal = Math.sign(next.engine.cursor.col - entity.at.col);
        const candidates = [
          ...(vertical === 0 ? [] : [{ line: entity.at.line + vertical, col: entity.at.col }]),
          ...(horizontal === 0 ? [] : [{ line: entity.at.line, col: entity.at.col + horizontal }]),
        ];
        const at = candidates.find(available);
        if (at !== undefined) moved = { ...entity, at };
      }
    }
    if (distance(moved.at, entity.at) > 0) events.push({ type: 'entity-moved', entity: id, from: entity.at, to: moved.at });
    next = { ...next, entities: next.entities.map((entry) => entry.id === id ? moved : entry) };
  }
  for (const entity of next.entities) {
    if (entity.def.behaviour.type !== 'follow' && entity.def.damage > 0 && distance(entity.at, next.engine.cursor) === 0) {
      next = { ...next, hearts: Math.max(0, next.hearts - entity.def.damage) };
      events.push({ type: 'player-hit', by: entity.id, hearts: next.hearts });
      if (entity.def.kind === 'blot') {
        // A hunter is thrown back to where it came from and hunts again; one that only lay in the way is spent.
        const lair = entity.lair === undefined ? entity.def.at : entity.lair;
        const returns = entity.def.behaviour.type === 'chase' && lair !== null && distance(lair, next.engine.cursor) > 1
          && blocked(next.engine.lines, lair, [], legend) === null
          && !next.entities.some(entry => entry.id !== entity.id && distance(entry.at, lair) === 0);
        next = { ...next, entities: returns ? next.entities.map(entry => entry.id === entity.id && lair !== null ? { ...entry, at: lair } : entry)
          : next.entities.filter(entry => entry.id !== entity.id) };
        events.push(returns && lair !== null ? { type: 'entity-moved', entity: entity.id, from: entity.at, to: lair }
          : { type: 'entity-removed', entity: entity.id, cause: 'hit' });
      }
    }
  }
  const damage = tileAt(legend, next.engine.lines, next.engine.cursor)?.damage ?? 0;
  if (damage > 0) {
    next = { ...next, hearts: Math.max(0, next.hearts - damage) };
    events.push({ type: 'player-hit', by: 'tile', hearts: next.hearts });
  }
  return next;
}
