import type { WorldState } from '@escape/world';
import type { FieldSign } from '../scene/labelLayout.js';
import type { Guide } from './guides.js';

/** The last battle: what to press next, one command at a time. */
const press = (...keys: readonly string[]): Guide => ({ keys });
const LAMP = { row: 1, wrong: 'the lamp is out', stem: 'the lamp is ', right: 'lit', at: 12 } as const;

function lampGuide(world: WorldState): Guide {
  const { lines, cursor: { line, col }, mode } = world.engine;
  const row = lines[LAMP.row] ?? '';
  const typed = row.startsWith(LAMP.stem) ? row.slice(LAMP.stem.length) : null;
  if (mode === 'insert') return typed !== null && LAMP.right.startsWith(typed) && line === LAMP.row ? press(...(typed === LAMP.right ? [] : [LAMP.right.slice(typed.length)]), '<Esc>') : press('<Esc>');
  if (row !== LAMP.wrong) return press('u');
  if (line !== LAMP.row) return press(...(line - LAMP.row > 1 ? [...String(line - LAMP.row)] : []), line > LAMP.row ? 'k' : 'j');
  return col < LAMP.at ? press('f', 'o') : col === LAMP.at ? press('c', 'w', LAMP.right, '<Esc>') : press('b');
}
export function pageGuide(step: string, world: WorldState): Guide | null { return step === 'lamp' ? lampGuide(world) : null; }
/** The battle draws its own marks on the rows. */
export function pageSigns(): readonly FieldSign[] { return []; }
