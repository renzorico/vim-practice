import type { SkillId } from '../types.js';
import type { DrillSkill } from './types.js';

/**
 * Engine allow-lists by the stage that completes them. They mirror the game's teaching order
 * (apps/game/src/play2/introducedAt.ts) one stage at a time, so a rep never needs a key the player has not met.
 */
const MARGIN = ['h', 'j', 'k', 'l'] as const;
const LOWLANDS = [...MARGIN, 'w', 'b', 'e', '$'] as const;
const LIGHTHOUSE = [...LOWLANDS, '0', '^', 'W', 'B', 'E'] as const;
const LOG = [...LIGHTHOUSE, 'i', 'A', 'I', '<Esc>'] as const;
const QUARRY_ROAD = [...LOG, 'x', 'r'] as const;
const CUT = [...QUARRY_ROAD, 'dd', 'u', '<C-r>'] as const;
const SHAFT = [...CUT, '.'] as const;
const LEDGER = [...SHAFT, 'o', 'D', 'a'] as const;
const FINDS = [...LEDGER, 'f', 't', ';', ','] as const;
const CANOPY = [...FINDS, 'F', 'T'] as const;
const GLADES = [...CANOPY, '{', '}', 'gg', 'G'] as const;
const GATES = [...GLADES, '%', '<C-d>', '<C-u>'] as const;
const JETTY = [...GATES, 'd'] as const;
const WAREHOUSE = [...JETTY, 'y', 'p'] as const;
const CUSTOMS = [...WAREHOUSE, '"'] as const;
const COUNTER = [...CUSTOMS, 'O'] as const;
const HARBOUR = [...COUNTER, 'c', 'C', 'P', 'yy'] as const;
const STACKS = [...HARBOUR, 'iw', 'aw'] as const;
const READING = [...STACKS, 'i(', 'a(', 'ib', 'ab'] as const;
const ARCHIVE = [...READING, 'ip', 'ap'] as const;
const NOTARY = [...ARCHIVE, 'i[', 'a[', 'i{', 'a{', 'iB', 'aB', 'it', 'at'] as const;
const CONTRACT = [...NOTARY, 'i"', 'a"', "i'", "a'"] as const;
const MOUTH = [...CONTRACT, '/', '?', 'n', 'N'] as const;
const GALLERY = [...MOUTH, '*', '#'] as const;
const MARKED = [...GALLERY, 'm', '`', "'"] as const;
const STUDY = [...MARKED, 'v', 'V', '<C-v>'] as const;
const PROGRAM = [...STUDY, '>', '<', 'gU', 'gu', '~', 'J', '<C-a>', '<C-x>', ':s'] as const;
const ROLL = [...PROGRAM, 'q', '@'] as const;

/**
 * Worlds 0-6, in teaching order; later skills interleave earlier ones in reps 8-10. <C-d>/<C-u> have no drill yet:
 * half a screen is 14 lines, and the drill page shows the whole buffer, not a window onto it.
 */
export const DRILL_SKILLS: readonly DrillSkill[] = [
  { id: 'motion.hjkl', name: 'Steps', keys: ['h', 'j', 'k', 'l'], stage: 'margin', allowed: MARGIN },
  { id: 'motion.count', name: 'Counts', keys: ['5j', '3l'], stage: 'margin', allowed: MARGIN },
  { id: 'motion.word', name: 'Words', keys: ['w', 'b', 'e'], stage: 'lowlands', allowed: LOWLANDS },
  { id: 'motion.line', name: 'Row ends', keys: ['0', '^', '$'], stage: 'lighthouse', allowed: LIGHTHOUSE },
  { id: 'motion.WORD', name: 'Big words', keys: ['W', 'B', 'E'], stage: 'lighthouse', allowed: LIGHTHOUSE },
  { id: 'mode.insert', name: 'Insert', keys: ['i', '<Esc>'], stage: 'log', allowed: LOG },
  { id: 'mode.edges', name: 'Row edges', keys: ['A', 'I'], stage: 'log', allowed: LOG },
  { id: 'edit.x', name: 'Delete a character', keys: ['x'], stage: 'quarry-road', allowed: QUARRY_ROAD },
  { id: 'edit.r', name: 'Replace a character', keys: ['r'], stage: 'quarry-road', allowed: QUARRY_ROAD },
  { id: 'edit.dd', name: 'Delete a row', keys: ['dd'], stage: 'cut', allowed: CUT },
  { id: 'edit.undo', name: 'Undo and redo', keys: ['u', '<C-r>'], stage: 'cut', allowed: CUT },
  { id: 'edit.dot', name: 'Repeat a change', keys: ['.'], stage: 'shaft', allowed: SHAFT },
  { id: 'mode.append', name: 'Append', keys: ['a'], stage: 'ledger', allowed: LEDGER },
  { id: 'mode.open', name: 'Open a row', keys: ['o'], stage: 'ledger', allowed: LEDGER },
  { id: 'edit.D', name: 'Delete to the end', keys: ['D'], stage: 'ledger', allowed: LEDGER },
  { id: 'motion.find', name: 'Find a letter', keys: ['f', 't'], stage: 'canopy', allowed: CANOPY },
  { id: 'motion.find-repeat', name: 'Find again', keys: [';', ','], stage: 'canopy', allowed: FINDS },
  { id: 'motion.find-back', name: 'Find to the left', keys: ['F', 'T'], stage: 'canopy', allowed: CANOPY },
  { id: 'motion.paragraph', name: 'Paragraphs', keys: ['{', '}'], stage: 'glades', allowed: GLADES },
  { id: 'motion.file', name: 'File ends', keys: ['gg', 'G'], stage: 'glades', allowed: GLADES },
  { id: 'motion.match', name: 'Matching bracket', keys: ['%'], stage: 'gates', allowed: GATES },
  { id: 'operator.d', name: 'Delete with a move', keys: ['dw', 'd2w', 'dt'], stage: 'jetty', allowed: JETTY },
  { id: 'operator.y', name: 'Copy and put', keys: ['yw', 'p'], stage: 'warehouse', allowed: WAREHOUSE },
  { id: 'register.named', name: 'Named places', keys: ['"ap', '"bp'], stage: 'customs', allowed: CUSTOMS },
  { id: 'mode.open-above', name: 'Open a row above', keys: ['O'], stage: 'counter', allowed: COUNTER },
  { id: 'operator.c', name: 'Change', keys: ['cw', 'C'], stage: 'harbour', allowed: HARBOUR },
  { id: 'edit.lines', name: 'Copy and move rows', keys: ['yy', 'P'], stage: 'harbour', allowed: HARBOUR },
  { id: 'textobj.word', name: 'Whole words', keys: ['daw', 'ciw'], stage: 'stacks', allowed: STACKS },
  { id: 'textobj.paren', name: 'Round brackets', keys: ['di(', 'ci(', 'da('], stage: 'reading', allowed: READING },
  { id: 'textobj.paragraph', name: 'Whole paragraphs', keys: ['dap'], stage: 'archive', allowed: ARCHIVE },
  { id: 'textobj.bracket', name: 'Other brackets and tags', keys: ['di[', 'di{', 'cit'], stage: 'notary', allowed: NOTARY },
  { id: 'textobj.quote', name: 'Quotes', keys: ['di"', 'ci"'], stage: 'contract', allowed: CONTRACT },
  { id: 'search.pattern', name: 'Search', keys: ['/', '?', 'n'], stage: 'mouth', allowed: MOUTH },
  { id: 'search.word', name: 'Search for this word', keys: ['*', '#'], stage: 'gallery', allowed: GALLERY },
  { id: 'mark.jump', name: 'Marks', keys: ['m', '`', "'"], stage: 'marked', allowed: MARKED },
  { id: 'visual.select', name: 'Blocks', keys: ['<C-v>'], stage: 'study', allowed: STUDY },
  { id: 'ex.substitute', name: 'Replace everywhere', keys: [':%s/'], stage: 'program', allowed: PROGRAM },
  { id: 'edit.indent', name: 'Move rows in and out', keys: ['>>', '<<', '>2j'], stage: 'program', allowed: PROGRAM },
  { id: 'edit.case', name: 'Capitals', keys: ['gUiw', 'guiw', '~'], stage: 'program', allowed: PROGRAM },
  { id: 'edit.join', name: 'Join rows', keys: ['J'], stage: 'program', allowed: PROGRAM },
  { id: 'edit.number', name: 'Count up and down', keys: ['<C-a>', '<C-x>'], stage: 'program', allowed: PROGRAM },
  { id: 'macro.run', name: 'Record and repeat', keys: ['qa', '@a', '@@'], stage: 'roll', allowed: ROLL },
];

export function drillSkill(id: SkillId): DrillSkill | undefined {
  return DRILL_SKILLS.find(skill => skill.id === id);
}

export function drillSkillsForStage(stageId: string): readonly DrillSkill[] {
  return DRILL_SKILLS.filter(skill => skill.stage === stageId);
}

/** Skills taught before `id`, in teaching order: the pool reps 8-10 interleave. */
export function earlierSkills(id: SkillId): readonly DrillSkill[] {
  const index = DRILL_SKILLS.findIndex(skill => skill.id === id);
  return index < 0 ? [] : DRILL_SKILLS.slice(0, index);
}
