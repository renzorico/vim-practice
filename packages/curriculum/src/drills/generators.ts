import { createEngine } from '../../../engine/src/engine.js';
import type { Key } from '@escape/engine';
import { createRng, int, pick, type Rng } from '../generators/rng.js';
import type { Difficulty } from '../phase3.js';
import type { SkillId } from '../types.js';
import {
  BLOCKS, CHANGED_CALLS, CHANGED_QUOTES, CLASSES, CONSTANTS, CORPUS, COUNTERS, CUT_ROWS, EMPTY_CALLS, SECRETS, type Snippet, type CorpusLine, FILES, FILLER_PAIRS, FILLER_WORDS, type FormField, FORMS, leftovers, QUOTED_LISTS, QUOTED_MAIL,
  PAIRS, RENAMES, SHOUTED, STATUS_LISTS, STRAY_KEYS, SWAPS, UNENDED, UNWRAPPED, WORDS,
} from './corpus.js';
import { solve } from '../solver/index.js';
import { buildRep, type RepDesign } from './rep.js';
import type { DrillRep } from './types.js';

const engine = createEngine();
/** Each difficulty draws its own stream, so difficulty 2 of seed 5 is not difficulty 1 of seed 5 again. */
const DIFFICULTY_STREAM = 7919;
const MAX_COUNT = 9;
const MAX_REDRAWS = 20;
const MAX_SOLVED = 500;
/**
 * The solver's work grows as (allowed commands)^(par - 1). Above this budget a search takes seconds and gigabytes
 * (a 5-key search rep over the World 6 allow-list is about 65 million nodes), so it is skipped.
 */
const SOLVE_BUDGET = 4_000_000;

/** True when checking a rep's par with the solver is cheap enough to do: no setup, and within SOLVE_BUDGET. */
export function solverAffordable(rep: DrillRep): boolean {
  const commands = rep.level.allowedCommands?.length ?? 0;
  // A typed search pattern is text the solver cannot type, and those buffers are the costliest to search.
  const typesCommandLine = rep.level.solution.includes('<CR>');
  return rep.setup.length === 0 && !typesCommandLine && commands ** (rep.level.par - 1) <= SOLVE_BUDGET;
}
/** Plain moves stay within this many steps per axis: `2l` only ties `ll`; from 3 steps a count is shorter. */
const MAX_PLAIN_STEPS = 2;

type Design = (rng: Rng, difficulty: Difficulty) => RepDesign;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function chars(text: string): Key[] {
  return [...text];
}

/**
 * `n` neighbouring rows of one file. `keep` says which rows will do: every row of the excerpt, or only row `only`.
 */
function corpusLines(rng: Rng, n: number, keep: (line: CorpusLine) => boolean = () => true, only?: number): string[] {
  const excerpts = FILES.flatMap(({ name, kind, lines }) => {
    const rows = lines.map(text => ({ kind, file: name, text }));
    return rows.slice(0, Math.max(0, rows.length - n + 1)).map((_, start) => rows.slice(start, start + n));
  }).filter(rows => rows.every((row, index) => (only !== undefined && index !== only) || keep(row)));
  if (excerpts.length === 0) throw new Error(`No ${n} neighbouring rows of the corpus fit`);
  return pick(rng, excerpts).map(row => row.text);
}

const prose = (line: CorpusLine): boolean => line.kind === 'prose';

/** Which file a corpus row belongs to: no two files share a row. */
function fileNameOf(text: string): string {
  return CORPUS.find(line => line.text === text)?.file ?? '';
}

/** Columns a motion key reaches, pressed again and again from `from`, without leaving the line. */
function stops(line: string, key: 'w' | 'b' | 'e' | 'W' | 'B' | 'E', from: number): number[] {
  let state = engine.init([line], { line: 0, col: from });
  const found: number[] = [];
  for (;;) {
    const result = engine.step(state, key);
    if (result.error !== null || result.state.cursor.col === state.cursor.col) return found;
    state = result.state;
    found.push(state.cursor.col);
  }
}

/** `key` pressed `times` times, as a count when that is shorter. */
function repeat(key: Key, times: number): Key[] {
  if (times <= 0) return [];
  if (times === 1) return [key];
  if (times === 2) return [key, key];
  return [...String(times), key];
}

/** `n` different rows that somebody meant to take out again, of the kind this file would have. */
function forgotten(rng: Rng, file: string, n: number): { what: string; rows: string[] } {
  const { what, rows } = leftovers(file);
  const first = int(rng, 0, rows.length - 1);
  return { what, rows: Array.from({ length: n }, (_, index) => rows[(first + index) % rows.length] ?? '') };
}

/** A word-start column `w` reaches from column 0, never the last word (where `$` would compete). */
function wordStopTarget(rng: Rng, line: string, min: number, max: number): { col: number; presses: number } {
  const starts = stops(line, 'w', 0).slice(0, -1);
  const presses = int(rng, Math.min(min, starts.length), Math.min(max, starts.length));
  return { col: starts[presses - 1] ?? 0, presses };
}

function swapLetter(rng: Rng, original: string): string {
  const options = 'aeioustrnl'.split('').filter(letter => letter !== original.toLowerCase());
  return pick(rng, options);
}

/** Columns of lowercase letters inside words, away from both ends of the line. */
function letterCols(line: string): number[] {
  return [...line].flatMap((char, col) => (/[a-z]/.test(char) && col > 0 && col < line.length - 2 ? [col] : []));
}

// ---------------------------------------------------------------------------
// World 0: steps and counts
// ---------------------------------------------------------------------------

const hjkl: Design = (rng, difficulty) => {
  const rows = difficulty === 1 ? 3 : 5;
  const lines = corpusLines(rng, rows);
  const across = difficulty === 1 ? int(rng, 0, 1) * int(rng, 1, 2) : int(rng, 1, MAX_PLAIN_STEPS);
  const down = difficulty === 1 ? (across === 0 ? int(rng, 1, 2) : 0) : int(rng, 1, difficulty === 2 ? 2 : MAX_PLAIN_STEPS);
  const goingDown = rng() < 0.5;
  const goingRight = rng() < 0.5;
  const startLine = goingDown ? int(rng, 0, rows - 1 - down) : int(rng, down, rows - 1);
  const startCol = int(rng, 6, 20);
  const vertical = goingDown ? 'j' : 'k';
  const horizontal = goingRight ? 'l' : 'h';
  return {
    goal: 'reach', goalText: 'Move to the dashed box.', lines, cursor: { line: startLine, col: startCol },
    keys: [...Array<Key>(down).fill(vertical), ...Array<Key>(across).fill(horizontal)],
  };
};

const count: Design = (rng, difficulty) => {
  const rows = 8;
  const lines = corpusLines(rng, rows);
  const down = difficulty === 2 ? 0 : int(rng, 4, rows - 1);
  const across = difficulty === 1 ? 0 : int(rng, 4, MAX_COUNT);
  const goingDown = rng() < 0.5;
  const goingRight = rng() < 0.5;
  const startLine = down === 0 ? int(rng, 0, rows - 1) : goingDown ? int(rng, 0, rows - 1 - down) : int(rng, down, rows - 1);
  const startCol = goingRight ? int(rng, 2, 12) : int(rng, 14, 24);
  return {
    goal: 'reach', goalText: 'Move to the dashed box. Put a number before the key.', lines,
    cursor: { line: startLine, col: startCol },
    keys: [...repeat(goingDown ? 'j' : 'k', down), ...repeat(goingRight ? 'l' : 'h', across)],
  };
};

// ---------------------------------------------------------------------------
// World 1: words and line ends
// ---------------------------------------------------------------------------

const word: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, 3);
  const text = lines[1] ?? '';
  if (difficulty === 1) {
    const target = wordStopTarget(rng, text, 1, 2);
    return { goal: 'reach', goalText: 'Jump to the marked word.', lines, cursor: { line: 1, col: 0 }, keys: repeat('w', target.presses) };
  }
  const variant = difficulty === 2 ? pick(rng, ['b', 'e'] as const) : pick(rng, ['w', 'b', 'e'] as const);
  const presses = int(rng, 2, 4);
  if (variant === 'b') {
    const end = text.length - 1;
    return { goal: 'reach', goalText: 'Jump back to the marked word.', lines, cursor: { line: 1, col: end }, keys: repeat('b', presses) };
  }
  const startStops = stops(text, 'w', 0);
  const from = difficulty === 3 ? (startStops[int(rng, 0, 1)] ?? 0) : 0;
  return {
    goal: 'reach', goalText: variant === 'e' ? 'Jump to the end of the marked word.' : 'Jump to the marked word.',
    lines, cursor: { line: 1, col: from }, keys: repeat(variant, presses),
  };
};

const INDENTED_FILES: readonly { readonly file: string; readonly rows: readonly string[] }[] = [
  { file: 'totals.py', rows: ['def total(orders):', '    paid = [one for one in orders if one.paid]', '    return sum(one.price for one in paid)'] },
  { file: 'greet.js', rows: ['function greet(user) {', '  const name = user.name || "friend";', '  return `Hello, ${name}`;', '}'] },
  { file: 'services.yml', rows: ['services:', '  shop:', '    image: books/shop:latest', '    ports: ["8080:80"]'] },
  { file: 'goods.html', rows: ['<ul>', '  <li>Maps and charts</li>', '  <li>Rope, by the coil</li>', '</ul>'] },
];

/** `^` goes to the first letter of a row, where `0` goes to the edge of the page. */
const firstLetter: Design = (rng, difficulty) => {
  const { file, rows: written } = pick(rng, INDENTED_FILES);
  const lines = [...written];
  const rows = lines.flatMap((text, row) => text.startsWith(' ') && (difficulty === 1 || row > 0) ? [row] : []);
  const row = pick(rng, rows);
  const text = lines[row] ?? '';
  if (difficulty === 3) {
    // From the edge of the page, where `0` leaves you.
    return { goal: 'reach', goalText: 'You are at the edge of the page. Jump to the first letter of the row.', file, lines, cursor: { line: row, col: 0 }, keys: ['^'] };
  }
  const from = difficulty === 1 ? row : row - 1;
  const width = difficulty === 1 ? text.length : (lines[from] ?? '').length;
  return {
    goal: 'reach', goalText: 'Jump to the first letter of the marked row.', file, lines,
    cursor: { line: from, col: int(rng, Math.floor(width / 2), width - 1) }, keys: [...(difficulty === 1 ? [] : ['j']), '^'],
  };
};

const line: Design = (rng, difficulty) => {
  if (rng() < 1 / 3) return firstLetter(rng, difficulty);
  const rows = difficulty === 3 ? 4 : 3;
  const lines = corpusLines(rng, rows);
  // A count on $ moves down first (3$ is 2j$), so two-line jumps only go to a line start.
  const toEnd = difficulty !== 3 && rng() < 0.5;
  const distance = difficulty === 1 ? 0 : difficulty === 2 ? 1 : 2;
  const startLine = toEnd ? int(rng, 0, rows - 1 - distance) : int(rng, distance, rows - 1);
  const middle = stops(lines[startLine] ?? '', 'w', 0);
  const col = middle[int(rng, 1, Math.max(1, middle.length - 3))] ?? 4;
  const vertical = toEnd ? 'j' : 'k';
  return {
    goal: 'reach', goalText: toEnd ? 'Jump to the end of the marked row.' : 'Jump to the start of the marked row.',
    lines, cursor: { line: startLine, col }, keys: [...repeat(vertical, distance), toEnd ? '$' : '0'],
  };
};

/** How many stops a punctuated row must save before the big words are worth their Shift. */
const WORDS_SAVED = 3;

/** `W`, `B` and `E` see only spaces: one press passes a whole path or call. */
const bigWord: Design = (rng, difficulty) => {
  const variant = difficulty === 1 ? 'W' : difficulty === 2 ? pick(rng, ['B', 'E'] as const) : pick(rng, ['W', 'B', 'E'] as const);
  const small = { W: 'w', B: 'b', E: 'e' } as const;
  const startOf = (text: string): number => variant === 'B' ? text.length - 1 : 0;
  /** Cells that n presses reach, where the small key would need several more. */
  const targets = (text: string): number[] => stops(text, variant, startOf(text)).slice(0, 4)
    .flatMap((col, index) => stops(text, small[variant], startOf(text)).indexOf(col) >= index + WORDS_SAVED ? [index + 1] : []);
  const lines = corpusLines(rng, 3, line => targets(line.text).length > 0, 1);
  const text = lines[1] ?? '';
  return {
    goal: 'reach', goalText: variant === 'E' ? 'Jump to the marked end. Only spaces end a word here.' : 'Jump to the marked start. Only spaces part the words here.',
    lines, cursor: { line: 1, col: startOf(text) }, keys: repeat(variant, pick(rng, targets(text))),
  };
};

// ---------------------------------------------------------------------------
// World 2: x r dd u . and insert
// ---------------------------------------------------------------------------

const deleteChar: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, 3);
  const text = lines[1] ?? '';
  const stray = pick(rng, STRAY_KEYS.filter(keys => difficulty === 3 || (difficulty === 1 ? keys.length === 1 : keys.length >= 3)));
  const goalText = `Somebody typed "${stray}" and did not mean to. Delete it.`;
  if (difficulty === 3) {
    // Before a word that follows a space, so `w` lands on it.
    const afterSpace = stops(text, 'w', 0).slice(0, -1).filter(col => text[col - 1] === ' ');
    const col = pick(rng, afterSpace.slice(0, 6));
    const broken = `${text.slice(0, col)}${stray}${text.slice(col)}`;
    lines[1] = broken;
    return {
      goal: 'transform', goalText, lines, cursor: { line: 1, col: 0 },
      keys: [...repeat('w', stops(broken, 'w', 0).indexOf(col) + 1), ...repeat('x', stray.length)],
    };
  }
  const col = pick(rng, letterCols(text));
  lines[1] = `${text.slice(0, col)}${stray}${text.slice(col)}`;
  return { goal: 'transform', goalText, lines, cursor: { line: 1, col }, keys: repeat('x', stray.length) };
};

const replaceChar: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, 3);
  const text = lines[1] ?? '';
  const typo = (source: string, col: number): string => `${source.slice(0, col)}${swapLetter(rng, source[col] ?? 'a')}${source.slice(col + 1)}`;
  if (difficulty === 1) {
    const col = pick(rng, letterCols(text));
    lines[1] = typo(text, col);
    return { goal: 'transform', goalText: 'Fix the typo.', lines, cursor: { line: 1, col }, keys: ['r', text[col] ?? 'a'] };
  }
  const starts = stops(text, 'w', 0).filter(col => /[a-z]/.test(text[col] ?? ''));
  const first = int(rng, 0, Math.max(0, starts.length - 3));
  const firstCol = starts[first] ?? 0;
  const firstPresses = stops(text, 'w', 0).indexOf(firstCol) + 1;
  let broken = typo(text, firstCol);
  const keys: Key[] = [...repeat('w', firstPresses), 'r', text[firstCol] ?? 'a'];
  if (difficulty === 3) {
    const secondCol = starts[int(rng, first + 1, starts.length - 1)] ?? firstCol;
    broken = typo(broken, secondCol);
    keys.push(...repeat('w', stops(text, 'w', firstCol).indexOf(secondCol) + 1), 'r', text[secondCol] ?? 'a');
  }
  lines[1] = broken;
  return { goal: 'transform', goalText: difficulty === 3 ? 'Fix both typos.' : 'Fix the typo.', lines, cursor: { line: 1, col: 0 }, keys };
};

const deleteLine: Design = (rng, difficulty) => {
  const text = corpusLines(rng, 4);
  const count = difficulty === 2 ? int(rng, 3, 4) : 1;
  const extra = forgotten(rng, fileNameOf(text[0] ?? ''), count);
  const at = difficulty === 3 ? int(rng, 2, 4) : int(rng, 0, 3);
  const lines = [...text.slice(0, at), ...extra.rows, ...text.slice(at)];
  const startLine = difficulty === 3 ? 0 : at;
  return {
    goal: 'transform', goalText: count > 1 ? `Delete the ${count} ${extra.what}s that were left in.` : `Delete the ${extra.what} that was left in.`,
    lines, cursor: { line: startLine, col: 0 },
    keys: [...repeat('j', at - startLine), ...(count > 1 ? [String(count)] : []), 'd', 'd'],
  };
};

const undo: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, 4);
  const row = int(rng, 0, 2);
  const cursor = { line: row, col: int(rng, 2, 12) };
  if (difficulty === 1) {
    return { goal: 'transform', goalText: 'A row was deleted by mistake. Bring it back.', lines, cursor, setup: ['d', 'd'], keys: ['u'] };
  }
  if (difficulty === 2) {
    return { goal: 'transform', goalText: 'The last two changes were mistakes. Undo both.', lines, cursor, setup: ['x', 'j', 'd', 'd'], keys: ['u', 'u'] };
  }
  return { goal: 'transform', goalText: 'You undid one change too many. Redo it.', lines, cursor, setup: ['d', 'd', 'u'], keys: ['<C-r>'] };
};

const dot: Design = (rng, difficulty) => {
  const text = corpusLines(rng, 4);
  const extra = forgotten(rng, fileNameOf(text[0] ?? ''), 3);
  const [first = '', second = '', third = ''] = extra.rows;
  const [one = '', two = '', three = '', four = ''] = text;
  const lines = difficulty === 1 ? [one, first, second, four]
    : difficulty === 2 ? [one, first, two, second, four] : [one, first, two, second, three, third, four];
  const keys: Key[] = difficulty === 1 ? ['.'] : difficulty === 2 ? ['j', '.'] : ['j', '.', 'j', '.'];
  return {
    goal: 'transform', goalText: `You deleted one ${extra.what}. Repeat it on the ${difficulty === 3 ? 'other two' : 'other one'}.`,
    lines, cursor: { line: 1, col: 0 }, setup: ['d', 'd'], keys,
  };
};

/** A sentence with one word taken out; `col` is where it goes back in. */
function missingWord(rng: Rng, original: string): { original: string; broken: string; word: string; col: number } {
  const words = original.split(' ');
  const index = int(rng, 1, words.length - 2);
  const removed = words[index] ?? '';
  const col = words.slice(0, index).join(' ').length + 1;
  const broken = [...words.slice(0, index), ...words.slice(index + 1)].join(' ');
  return { original, broken, word: removed, col };
}

function moveTo(text: string, from: number, col: number): Key[] {
  const forward = stops(text, 'w', from).indexOf(col);
  if (forward >= 0) return repeat('w', forward + 1);
  const back = stops(text, 'b', from).indexOf(col);
  if (back >= 0) return repeat('b', back + 1);
  throw new Error(`No word move from ${from} to ${col} in "${text}"`);
}

const insert: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, 3, prose);
  const gap = missingWord(rng, lines[1] ?? '');
  lines[1] = gap.broken;
  const from = difficulty === 1 ? gap.col : difficulty === 2 ? 0 : gap.broken.length - 1;
  return {
    goal: 'transform', goalText: `A word is missing: "${gap.word}". Put it back.`, lines, cursor: { line: 1, col: from },
    keys: [...(from === gap.col ? [] : moveTo(gap.broken, from, gap.col)), 'i', ...chars(`${gap.word} `), '<Esc>'],
  };
};

const append: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, 3, prose);
  const target = difficulty === 3 ? 2 : 1;
  const text = lines[target] ?? '';
  const words = text.split(' ');
  const candidates = words.flatMap((entry, index) => (/^[a-z]{5,}$/.test(entry) ? [index] : []));
  const index = candidates.length > 0 ? pick(rng, candidates) : 1;
  const whole = words[index] ?? '';
  const cut = int(rng, 1, Math.min(3, whole.length - 2));
  const kept = whole.slice(0, whole.length - cut);
  const end = words.slice(0, index).join(' ').length + (index > 0 ? 1 : 0) + kept.length - 1;
  const broken = [...words.slice(0, index), kept, ...words.slice(index + 1)].join(' ');
  lines[target] = broken;
  const ends = stops(broken, 'e', 0);
  const toEnd = (): Key[] => (end === 0 ? [] : repeat('e', ends.indexOf(end) + 1));
  const move: Key[] = difficulty === 1 ? [] : difficulty === 2 ? toEnd() : ['j', ...toEnd()];
  return {
    goal: 'transform', goalText: `Finish the word "${whole}".`, lines,
    cursor: difficulty === 1 ? { line: 1, col: end } : { line: difficulty === 3 ? 1 : 1, col: 0 },
    keys: [...move, 'a', ...chars(whole.slice(kept.length)), '<Esc>'],
  };
};

const INDENT = '    ';

const edges: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, 3, prose);
  const endLine = lines[0] ?? '';
  const trimmed = endLine.slice(0, -1);
  const startText = lines[1] ?? '';
  const firstSpace = startText.indexOf(' ');
  const firstWord = startText.slice(0, firstSpace);
  const indentedBroken = `${INDENT}${startText.slice(firstSpace + 1)}`;
  if (difficulty === 1) {
    lines[0] = trimmed;
    return {
      goal: 'transform', goalText: 'Add the missing full stop at the end of the row.', lines, cursor: { line: 0, col: int(rng, 4, 16) },
      keys: ['A', '.', '<Esc>'],
    };
  }
  lines[1] = indentedBroken;
  if (difficulty === 2) {
    return {
      goal: 'transform', goalText: `Add the missing first word, "${firstWord}", to the indented row.`, lines,
      cursor: { line: 1, col: int(rng, 10, 20) }, keys: ['I', ...chars(`${firstWord} `), '<Esc>'],
    };
  }
  lines[0] = trimmed;
  return {
    goal: 'transform', goalText: `Add the missing full stop, then the missing first word, "${firstWord}".`, lines,
    cursor: { line: 0, col: int(rng, 4, 16) }, keys: ['A', '.', '<Esc>', 'j', 'I', ...chars(`${firstWord} `), '<Esc>'],
  };
};

const SHORT_LINES: readonly string[] = ['See you on Monday.', 'Thank you, Ana.', 'More next week.', 'Please say yes.', 'Any questions?'];

const open: Design = (rng, difficulty) => {
  const text = corpusLines(rng, 4, prose);
  const first = pick(rng, SHORT_LINES);
  const second = pick(rng, SHORT_LINES.filter(entry => entry !== first));
  if (difficulty === 3) {
    return {
      goal: 'transform', goalText: `Add the row "${first}" under row 1, and "${second}" under row 2.`, lines: text,
      cursor: { line: 0, col: int(rng, 2, 12) }, keys: ['o', ...chars(first), '<Esc>', 'j', 'o', ...chars(second), '<Esc>'],
    };
  }
  const below = difficulty === 1 ? 0 : int(rng, 2, 3);
  return {
    goal: 'transform', goalText: `Add the row "${first}" under row ${below + 1}.`, lines: text,
    cursor: { line: 0, col: int(rng, 2, 12) }, keys: [...repeat('j', below), 'o', ...chars(first), '<Esc>'],
  };
};

/** `O` is `o` upwards: the only way to type a row above the first one. */
const openAbove: Design = (rng, difficulty) => {
  const text = corpusLines(rng, 4, prose);
  const first = pick(rng, SHORT_LINES);
  const row = difficulty === 1 ? 0 : difficulty === 2 ? int(rng, 2, 3) : int(rng, 1, 2);
  // Coming up from below, `O` is one step nearer than `o`.
  const from = difficulty === 3 ? 3 : row;
  return {
    goal: 'transform', goalText: row === 0 ? `Add the row "${first}" at the very top.` : `Add the row "${first}" above row ${row + 1}.`, lines: text,
    cursor: { line: from, col: int(rng, 2, 12) }, keys: [...repeat('k', from - row), 'O', ...chars(first), '<Esc>'],
  };
};

/** A line that ends in a letter, so what is stuck to its end is a separate Vim word. */
function plainEnd(text: string): string {
  return text.endsWith('.') ? text.slice(0, -1) : text;
}

const deleteToEnd: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, 3, prose).map(plainEnd);
  const goalText = 'Somebody doubted this row. Delete the question marks at its end.';
  const doubt = (row: number): number => {
    const clean = lines[row] ?? '';
    lines[row] = `${clean}${'?'.repeat(int(rng, 3, 6))}`;
    return clean.length;
  };
  if (difficulty === 1) {
    const col = doubt(1);
    return { goal: 'transform', goalText, lines, cursor: { line: 1, col }, keys: ['D'] };
  }
  doubt(1);
  if (difficulty === 2) {
    return { goal: 'transform', goalText, lines, cursor: { line: 1, col: 0 }, keys: ['$', 'b', 'D'] };
  }
  return {
    goal: 'transform', goalText, lines, cursor: { line: 0, col: int(rng, 2, 12) },
    keys: ['j', '$', 'b', 'D'],
  };
};

// ---------------------------------------------------------------------------
// World 3: f t ; , { } gg G %
// ---------------------------------------------------------------------------

/** A character worth finding: a letter or punctuation, never a space. */
const FINDABLE = /[A-Za-z(),.:;"=_[\]{}]/;
/** Close finds are a step or two of `l`; a find earns its keys from here on. */
const MIN_FIND_DISTANCE = 6;
/** `9h` covers nine columns; the letter behind is further back, so only `,` gets there in three keys. */
const BACK_FIND_DISTANCE = 10;

/** Columns after `from` where `char` occurs on `text`, in order. */
function occurrences(text: string, char: string, from: number): number[] {
  return [...text].flatMap((entry, col) => (col > from && entry === char ? [col] : []));
}

interface Find { readonly char: string; readonly col: number }

/** Characters whose first occurrence after `from` is at least `MIN_FIND_DISTANCE` away: one `f` lands there. */
function firstFinds(text: string, from: number): Find[] {
  const seen = new Set<string>();
  const finds: Find[] = [];
  for (let col = from + 1; col < text.length; col += 1) {
    const char = text[col] ?? '';
    if (seen.has(char)) continue;
    seen.add(char);
    if (FINDABLE.test(char) && col - from >= MIN_FIND_DISTANCE) finds.push({ char, col });
  }
  return finds;
}

const find: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, 3);
  const row = difficulty === 3 ? 2 : 1;
  const from = int(rng, 0, 6);
  const text = lines[row] ?? '';
  const key = difficulty === 1 ? 'f' : difficulty === 2 ? 't' : pick(rng, ['f', 't'] as const);
  // `t` stops one short, so its target needs a character between the cursor and the one it names.
  const target = pick(rng, firstFinds(text, from).filter(entry => key === 'f' || entry.col - from > MIN_FIND_DISTANCE));
  return {
    // The mark is where the cursor lands: on the letter for `f`, one short of the named letter for `t`.
    goal: 'reach', goalText: key === 'f' ? 'Jump to the marked letter.' : `Jump to the cell just before the "${target.char}", with \`t\`.`,
    lines, cursor: { line: 1, col: from }, keys: [...(row === 2 ? ['j'] : []), key, target.char],
  };
};

/** `F` and `T` look to the left. */
const findBack: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, 3);
  const text = lines[1] ?? '';
  const from = text.length - 1 - int(rng, 0, 4);
  const mirrored = firstFinds([...text].reverse().join(''), text.length - 1 - from).map(({ char, col }) => ({ char, col: text.length - 1 - col }));
  const key = difficulty === 1 ? 'F' : difficulty === 2 ? 'T' : pick(rng, ['F', 'T'] as const);
  const target = pick(rng, mirrored.filter(entry => key === 'F' || from - entry.col > MIN_FIND_DISTANCE));
  return {
    goal: 'reach', goalText: key === 'F' ? 'Jump back to the marked letter.' : `Jump back to the cell just after the "${target.char}", with \`T\`.`,
    lines, cursor: { line: 1, col: from }, keys: [key, target.char],
  };
};

const findRepeat: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, 3);
  const text = lines[1] ?? '';
  if (difficulty === 3) {
    // Between two of the same letter: find forward, then `,` back past the cursor to the one before it. The one
    // behind sits inside a word (so `b` and `0` never land on it) and further back than `9h` reaches.
    const options = [...text].flatMap((char, col) => {
      if (!FINDABLE.test(char) || col === 0 || text[col - 1] === ' ') return [];
      const after = occurrences(text, char, col)[0];
      return after !== undefined && after - col > BACK_FIND_DISTANCE ? [{ char, before: col, after }] : [];
    });
    const choice = pick(rng, options);
    const from = int(rng, choice.before + BACK_FIND_DISTANCE, choice.after - 1);
    return {
      goal: 'reach', goalText: `The marked "${choice.char}" is behind you. Find forward, then go back with \`,\`.`,
      lines, cursor: { line: 1, col: from }, keys: ['f', choice.char, ','],
    };
  }
  // The second of a letter: one find lands on the first, `;` goes on to the next.
  const key = difficulty === 1 ? 'f' : 't';
  const options = [...new Set(text)].flatMap(char => {
    if (!FINDABLE.test(char)) return [];
    const [first, second] = occurrences(text, char, 0);
    return first !== undefined && second !== undefined && second - first >= 3 && first >= 2 ? [{ char, first }] : [];
  });
  const choice = pick(rng, options);
  return {
    goal: 'reach', goalText: key === 'f' ? `Jump to the second "${choice.char}": find the first, then \`;\`.` : `Jump to the cell just before the second "${choice.char}": \`t\` first, then \`;\`.`,
    lines, cursor: { line: 1, col: 0 }, keys: [key, choice.char, ';'],
  };
};

/** Paragraphs of corpus lines with a blank line between them, and the row of each blank. */
function paragraphs(rng: Rng, sizes: readonly number[]): { lines: string[]; blanks: number[] } {
  const text = corpusLines(rng, sizes.reduce((sum, size) => sum + size, 0));
  const lines: string[] = [];
  const blanks: number[] = [];
  let used = 0;
  sizes.forEach((size, index) => {
    if (index > 0) { blanks.push(lines.length); lines.push(''); }
    lines.push(...text.slice(used, used + size));
    used += size;
  });
  return { lines, blanks };
}

const paragraph: Design = (rng, difficulty) => {
  const { lines, blanks } = paragraphs(rng, Array.from({ length: 4 }, () => int(rng, 2, 3)));
  const forward = difficulty === 1 || (difficulty === 3 && rng() < 0.5);
  const hops = difficulty === 3 ? 2 : 1;
  // Start inside a paragraph `hops` blanks away from the target blank.
  const target = forward ? (blanks[int(rng, hops - 1, blanks.length - 1)] ?? 0) : (blanks[int(rng, 0, blanks.length - hops)] ?? 0);
  const targetIndex = blanks.indexOf(target);
  const start = forward ? (blanks[targetIndex - hops] ?? -1) + 1 : (blanks[targetIndex + hops] ?? lines.length) - 1;
  return {
    goal: 'reach', goalText: forward ? 'Jump down to the marked empty row.' : 'Jump up to the marked empty row.',
    lines, cursor: { line: start, col: int(rng, 2, 12) }, keys: repeat(forward ? '}' : '{', hops),
  };
};

const FILE_ROWS = 16;

const file: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, FILE_ROWS);
  const col = int(rng, 4, 16);
  if (difficulty === 1) {
    return { goal: 'reach', goalText: 'Jump to the last row.', lines, cursor: { line: int(rng, 0, 4), col }, keys: ['G'] };
  }
  if (difficulty === 2) {
    return { goal: 'reach', goalText: 'Jump to the first row.', lines, cursor: { line: int(rng, FILE_ROWS - 5, FILE_ROWS - 1), col }, keys: ['g', 'g'] };
  }
  // Too far for a count on j or k (the solver counts up to 9): only a line number gets there in two keys.
  const target = int(rng, 2, 5);
  return {
    goal: 'reach', goalText: `Jump to row ${target}: type its number, then \`G\`.`, lines,
    cursor: { line: int(rng, target + 10, FILE_ROWS - 1), col }, keys: [String(target), 'G'],
  };
};

const OPENERS = '([{';
const CLOSERS = ')]}';

/** Bracket pairs on a line, as the engine's `%` matches them, at least `min` columns apart. */
function bracketPairs(text: string, min: number): Array<{ open: number; close: number }> {
  return [...text].flatMap((char, col) => {
    if (!OPENERS.includes(char)) return [];
    const result = engine.step(engine.init([text], { line: 0, col }), '%');
    const close = result.state.cursor.col;
    return result.error === null && CLOSERS.includes(text[close] ?? '') && close - col >= min ? [{ open: col, close }] : [];
  });
}

/** The first bracket on a line, when it opens a pair `%` can reach from column 0. */
function leadingPair(text: string): { open: number; close: number } | undefined {
  const first = [...text].findIndex(char => OPENERS.includes(char) || CLOSERS.includes(char));
  return bracketPairs(text, 4).find(pair => pair.open === first && first > 0);
}

const match: Design = (rng, difficulty) => {
  if (difficulty === 2) {
    // From the line start, % looks right for the first bracket, then jumps to its partner.
    const lines = corpusLines(rng, 3, entry => entry.kind === 'code' && leadingPair(entry.text) !== undefined, 1);
    return { goal: 'reach', goalText: 'Jump to the bracket that closes the first one in this row.', lines, cursor: { line: 1, col: 0 }, keys: ['%'] };
  }
  const lines = corpusLines(rng, 3, entry => entry.kind === 'code' && bracketPairs(entry.text, 4).length > 0, 1);
  const pair = pick(rng, bracketPairs(lines[1] ?? '', 4));
  const back = difficulty === 3;
  return {
    goal: 'reach', goalText: back ? 'Jump back to the bracket that opens this one.' : 'Jump to the bracket that closes this one.',
    lines, cursor: { line: 1, col: back ? pair.close : pair.open }, keys: ['%'],
  };
};

// ---------------------------------------------------------------------------
// World 4: d with a motion, y p, registers, c C, yy P
// ---------------------------------------------------------------------------

/** C rewrites at most this many characters: long enough to mean the line end, short enough to type. */
const MAX_REWRITE = 18;

/** A sentence with words it does not need before one of its own (a word that follows a space). */
function padded(rng: Rng, text: string, extra: string): { line: string; col: number } {
  const afterSpace = stops(text, 'w', 0).filter(col => text[col - 1] === ' ');
  const col = pick(rng, afterSpace.slice(0, 6));
  return { line: `${text.slice(0, col)}${extra} ${text.slice(col)}`, col };
}

/** The first comma of a call with one more thing after it and no bracket in between: what `dt)` cuts there. */
function secondArgument(text: string): number | undefined {
  const found = /\(([^(),]+)(, [^(),]+)\)/.exec(text);
  return found === null ? undefined : found.index + 1 + (found[1]?.length ?? 0);
}

const deleteMotion: Design = (rng, difficulty) => {
  if (difficulty === 2 && rng() < 0.5) {
    const lines = corpusLines(rng, 3, line => secondArgument(line.text) !== undefined, 1);
    return {
      goal: 'transform', goalText: 'Only the first thing in the brackets is needed. Delete from the comma up to the ")": `dt)`.', lines,
      cursor: { line: 1, col: secondArgument(lines[1] ?? '') ?? 0 }, keys: ['d', 't', ')'],
    };
  }
  const lines = corpusLines(rng, 3, prose);
  const extra = pick(rng, difficulty === 2 ? FILLER_PAIRS : FILLER_WORDS);
  const wordy = padded(rng, lines[1] ?? '', extra);
  lines[1] = wordy.line;
  if (difficulty === 1) {
    return { goal: 'transform', goalText: `The sentence does not need "${extra}". Delete it with \`d\` and a move, such as \`dw\`.`, lines, cursor: { line: 1, col: wordy.col }, keys: ['d', 'w'] };
  }
  if (difficulty === 2) {
    return { goal: 'transform', goalText: `The sentence does not need "${extra}". Delete both words at once: \`d2w\`.`, lines, cursor: { line: 1, col: wordy.col }, keys: ['d', '2', 'w'] };
  }
  return {
    goal: 'transform', goalText: `The sentence does not need "${extra}". Go to it, then delete it.`, lines, cursor: { line: 1, col: 0 },
    keys: [...moveTo(wordy.line, 0, wordy.col), 'd', 'w'],
  };
};

/** A word of at least `min` letters in a sentence, with the column where it starts. */
function longWord(rng: Rng, text: string, min: number): { word: string; col: number } {
  const options = stops(text, 'w', 0).flatMap(col => {
    const word = /^[a-z]+/.exec(text.slice(col))?.[0] ?? '';
    // Never the line's last word: there C changes it in one key fewer than cw.
    const last = col + word.length >= text.length;
    return word.length >= min && col > 0 && !last ? [{ word, col }] : [];
  });
  if (options.length === 0) throw new Error(`No word of ${min}+ letters to change in "${text}"`);
  return pick(rng, options);
}

/** Long words of a line after its first, with the column each starts at. */
function longWords(text: string, min: number): Array<{ word: string; col: number }> {
  return stops(text, 'w', 0).flatMap(col => {
    const word = new RegExp(`^[a-z]{${min},}`).exec(text.slice(col))?.[0];
    return word !== undefined && col > 0 && text[col - 1] === ' ' ? [{ word, col }] : [];
  });
}

const valueCol = (field: FormField): number => field.label.length;
/** Down one row and to its end: from far enough right, `j` alone lands on the end of a shorter row. */
function downToEnd(col: number, below: string): Key[] {
  return col >= below.length - 1 ? ['j'] : ['j', '$'];
}

const yankPut: Design = (rng, difficulty) => {
  const form = pick(rng, FORMS);
  const field = pick(rng, form.fields);
  const [near, far] = field.blanks;
  const cursor = { line: 1, col: valueCol(field) };
  const filled = `${field.label}${field.value}`;
  if (difficulty === 3) {
    const first = downToEnd(cursor.col, near);
    return {
      goal: 'transform', goalText: `Copy "${field.value}" once and put it in both empty rows.`, file: form.file,
      lines: [form.head, filled, near, far, form.foot], cursor,
      keys: ['y', 'w', ...first, 'p', ...downToEnd(near.length + field.value.length - 1, far), 'p'],
    };
  }
  const blank = difficulty === 1 ? near : far;
  return {
    goal: 'transform', goalText: `The next row wants the same: copy "${field.value}" with \`yw\` and put it there.`, file: form.file,
    lines: [form.head, filled, blank, form.foot], cursor, keys: ['y', 'w', ...downToEnd(cursor.col, blank), 'p'],
  };
};

const register: Design = (rng, difficulty) => {
  const form = pick(rng, FORMS);
  const [first, second] = form.fields;
  const note = pick(rng, leftovers(form.file).rows);
  const wide = int(rng, 0, 1);
  const forFirst = first.blanks[wide] ?? '';
  const forSecond = second.blanks[wide] ?? '';
  const lines = [`${first.label}${first.value}`, `${second.label}${second.value}`, note, forFirst, forSecond, form.foot];
  // Deleting the note fills the unnamed register, so plain p would put the note: only the names keep the values.
  const copyBoth: Key[] = ['"', 'a', 'y', 'w', 'j', '0', ...moveTo(lines[1] ?? '', 0, valueCol(second)), '"', 'b', 'y', 'w', 'j', 'd', 'd'];
  const cursor = { line: 0, col: valueCol(first) };
  const held = `Place a holds "${first.value}", place b holds "${second.value}".`;
  if (difficulty === 3) {
    return {
      goal: 'transform', goalText: `${held} Fill in both rows.`, file: form.file, lines, cursor, setup: [...copyBoth, '$'],
      keys: ['"', 'a', 'p', ...downToEnd(forFirst.length + first.value.length - 1, forSecond), '"', 'b', 'p'],
    };
  }
  const last = difficulty === 2;
  return {
    goal: 'transform', goalText: `${held} Fill in this row with the right one.`, file: form.file, lines, cursor,
    setup: [...copyBoth, ...(last ? ['j'] : []), '$'], keys: ['"', last ? 'b' : 'a', 'p'],
  };
};

const change: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, 3, line => prose(line) && longWords(plainEnd(line.text), 5).some(entry => entry.col + entry.word.length < plainEnd(line.text).length), 1).map(plainEnd);
  const text = lines[1] ?? '';
  const right = longWord(rng, text, 5);
  const wrong = pick(rng, WORDS.filter(entry => entry !== right.word && entry.length >= 3));
  lines[1] = `${text.slice(0, right.col)}${wrong}${text.slice(right.col + right.word.length)}`;
  if (difficulty === 3) {
    // The line's end is wrong from the bad word on: C rewrites to the end of the line. Only near the end, so the
    // rewrite stays short.
    const near = stops(text, 'w', 0).filter(col => text.length - col <= MAX_REWRITE && /^[a-z]{3,}/.test(text.slice(col)));
    const col = near.length > 0 ? pick(rng, near) : right.col;
    const tail = text.slice(col);
    const bad = /^[a-z]+/.exec(tail)?.[0] ?? '';
    const typo = pick(rng, WORDS.filter(entry => entry !== bad));
    lines[1] = `${text.slice(0, col)}${typo} ???`;
    return {
      goal: 'transform', goalText: `Everything from "${typo}" on is wrong. Change it to "${tail}".`, lines,
      cursor: { line: 1, col }, keys: ['C', ...chars(tail), '<Esc>'],
    };
  }
  const move: Key[] = difficulty === 1 ? [] : moveTo(lines[1] ?? '', 0, right.col);
  return {
    goal: 'transform', goalText: `"${wrong}" should read "${right.word}". Change the word.`, lines,
    cursor: { line: 1, col: difficulty === 1 ? right.col : 0 }, keys: [...move, 'c', 'w', ...chars(right.word), '<Esc>'],
  };
};

const lineCopy: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, difficulty === 2 ? 6 : 4);
  if (difficulty === 1) {
    const row = int(rng, 0, 2);
    return { goal: 'transform', goalText: 'Copy this row and put the copy below it, ready to edit.', lines, cursor: { line: row, col: int(rng, 2, 12) }, keys: ['y', 'y', 'p'] };
  }
  if (difficulty === 2) {
    // P puts above: one line up, then P, beats two lines up and p.
    const row = int(rng, 2, 4);
    return {
      goal: 'transform', goalText: 'Copy this row and put the copy above the row before it: `P` puts above.', lines,
      cursor: { line: row, col: int(rng, 2, 12) }, keys: ['y', 'y', 'k', 'P'],
    };
  }
  // A line out of place: cut it and put it back above the line before it.
  // Never the last line: dd there leaves the cursor a line up, and k P would land one line too high.
  const row = int(rng, 1, 2);
  return {
    goal: 'transform', goalText: 'Swap this row with the one above it: `dd`, `k`, `P`.', lines,
    cursor: { line: row, col: int(rng, 2, 12) }, keys: ['d', 'd', 'k', 'P'],
  };
};

// ---------------------------------------------------------------------------
// World 5: text objects iw aw i( a( ip ap i[ i{ it i" a"
// ---------------------------------------------------------------------------

interface Span { readonly open: number; readonly close: number }

/** Columns strictly inside a span, past its first inner character and outside any span nested in it. */
function innerCols(span: Span, nested: readonly Span[], text: string): number[] {
  const cols: number[] = [];
  for (let col = span.open + 2; col < span.close; col += 1) {
    const inNested = nested.some(other => other.open > span.open && other.open <= col && col <= other.close);
    if (!inNested && !'()[]{}"<>'.includes(text[col] ?? '')) cols.push(col);
  }
  return cols;
}

/** Every bracket pair and string on a line, of any length: the spans a cursor must not stand inside. */
function allSpans(text: string): Span[] {
  return [...bracketPairs(text, 0), ...quoteSpans(text, 0)];
}

/** Bracket spans of one kind on a line, as `%` matches them. */
function spansOf(text: string, opener: string, minInner: number): Span[] {
  return bracketPairs(text, 0).filter(pair => text[pair.open] === opener && pair.close - pair.open - 1 >= minInner)
    .map(pair => ({ open: pair.open, close: pair.close }));
}

/** Double-quoted strings on a line, paired from the start as Vim pairs them. */
function quoteSpans(text: string, minInner: number): Span[] {
  const quotes = [...text].flatMap((char, col) => (char === '"' ? [col] : []));
  const spans: Span[] = [];
  for (let index = 0; index + 1 < quotes.length; index += 2) {
    const open = quotes[index] ?? 0;
    const close = quotes[index + 1] ?? 0;
    if (close - open - 1 >= minInner) spans.push({ open, close });
  }
  return spans;
}

/** The inner text of a tag pair, `<b>text</b>`, as a span from `>` to `<`. */
function tagSpans(text: string, minInner: number): Span[] {
  const found = /<(\w+)[^>]*>([^<]+)<\/\1>/.exec(text);
  if (found === null) return [];
  const open = found.index + found[0].indexOf('>');
  const close = open + 1 + (found[2]?.length ?? 0);
  return close - open - 1 >= minInner ? [{ open, close }] : [];
}

/** A code line with a span of the right kind, and a cursor inside it (never on its first inner character). */
function spanRep(rng: Rng, spans: (text: string) => Span[]): { lines: string[]; span: Span; col: number } {
  const usable = (text: string): Span[] => spans(text).filter(span => innerCols(span, allSpans(text), text).length > 0);
  // Only the edited middle row needs the span; its neighbours come from the same file.
  const lines = corpusLines(rng, 3, entry => entry.kind === 'code' && usable(entry.text).length > 0, 1);
  const text = lines[1] ?? '';
  const span = pick(rng, usable(text));
  return { lines, span, col: pick(rng, innerCols(span, allSpans(text), text)) };
}

/** One of these snippets, with the cursor somewhere inside the brackets or quotes of its middle row, and the text that belongs there. */
function snippetRep(rng: Rng, snippets: readonly Snippet[], spans: (text: string) => Span[]): Pick<RepDesign, 'file' | 'lines' | 'cursor'> & { text: string } {
  const { file, rows, to } = pick(rng, snippets);
  const span = spans(rows[1])[0];
  if (span === undefined) throw new Error(`Nothing to stand in: ${rows[1]}`);
  return { file, lines: rows, cursor: { line: 1, col: int(rng, span.open + 2, span.close - 1) }, text: to };
}

/**
 * New text for a change from inside an object. It differs from the old in its first and last letters, or `cw`
 * from the cursor (shared start) or `cb` (shared end) would beat changing the whole object.
 */
function unlike(options: readonly string[], old: string): string[] {
  return options.filter(entry => entry[0] !== old[0] && entry[entry.length - 1] !== old[old.length - 1]);
}

const wordObject: Design = (rng, difficulty) => {
  if (difficulty === 3) {
    const list = pick(rng, STATUS_LISTS);
    return {
      goal: 'transform', goalText: `All three are "${list.to}" now. Change the first "${list.from}" with \`ciw\`, then repeat it with \`.\`.`, file: list.file,
      lines: list.rows.map(row => `${list.from}: ${row}`), cursor: { line: 0, col: int(rng, 1, list.from.length - 1) },
      keys: ['c', 'i', 'w', ...chars(list.to), '<Esc>', 'j', '.', 'j', '.'],
    };
  }
  const changeable = (text: string): boolean => longWords(text, 5).some(entry => entry.col + entry.word.length < text.length);
  const lines = corpusLines(rng, 3, line => prose(line) && changeable(plainEnd(line.text)), 1).map(plainEnd);
  const text = lines[1] ?? '';
  if (difficulty === 2) {
    // A wrong word: change it from anywhere inside it.
    const right = longWord(rng, text, 5);
    const wrong = pick(rng, unlike(WORDS.filter(entry => entry.length >= 4), right.word));
    lines[1] = `${text.slice(0, right.col)}${wrong}${text.slice(right.col + right.word.length)}`;
    return {
      goal: 'transform', goalText: `"${wrong}" should read "${right.word}". Change the whole word with \`ciw\`.`, lines,
      cursor: { line: 1, col: right.col + int(rng, 1, wrong.length - 1) }, keys: ['c', 'i', 'w', ...chars(right.word), '<Esc>'],
    };
  }
  const extra = pick(rng, FILLER_WORDS);
  const wordy = padded(rng, text, extra);
  lines[1] = wordy.line;
  return {
    goal: 'transform', goalText: `The sentence does not need "${extra}". You are in the middle of it: \`daw\` deletes the word and its space.`,
    lines, cursor: { line: 1, col: wordy.col + int(rng, 2, extra.length - 2) }, keys: ['d', 'a', 'w'],
  };
};

const parenObject: Design = (rng, difficulty) => {
  if (difficulty === 3) {
    const text = pick(rng, CLASSES);
    const open = text.indexOf('(');
    return {
      goal: 'transform', goalText: 'The class needs no parent any more. Delete the brackets and the name in them: `da(`.', file: 'reports.py',
      lines: ['from shop.base import everything', text, 'currency = "EUR"'],
      cursor: { line: 1, col: int(rng, open + 2, text.indexOf(')') - 1) }, keys: ['d', 'a', '('],
    };
  }
  const { text, ...shown } = snippetRep(rng, difficulty === 1 ? EMPTY_CALLS : CHANGED_CALLS, row => spansOf(row, '(', 2));
  return difficulty === 1
    ? { goal: 'transform', goalText: 'This call needs nothing in its brackets now. Empty them with `di(`; the ( ) stay.', ...shown, keys: ['d', 'i', '('] }
    : { goal: 'transform', goalText: `It should say "${text}" in the brackets. Change what is there with \`ci(\`.`, ...shown, keys: ['c', 'i', '(', ...chars(text), '<Esc>'] };
};

const OLD_PARAGRAPH: readonly string[] = ['OLD TEXT, take out before printing.', 'It says what the part above says.', 'It was written for the first edition.'];

const paragraphObject: Design = (rng, difficulty) => {
  const sizes = Array.from({ length: 4 }, () => int(rng, 2, 3));
  const { lines, blanks } = paragraphs(rng, sizes);
  const starts = [0, ...blanks.map(row => row + 1)];
  // A paragraph to move needs an empty row after the next one to put it on.
  const at = difficulty === 3 ? int(rng, 0, sizes.length - 3) : difficulty === 1 ? int(rng, 1, sizes.length - 1) : sizes.length - 1;
  const first = starts[at] ?? 0;
  const size = sizes[at] ?? 2;
  // Never the first row of it: from there a counted dd deletes the same rows in as many keys.
  const cursor = { line: first + int(rng, 1, size - 1), col: int(rng, 2, 8) };
  if (difficulty === 3) {
    return {
      goal: 'transform', goalText: 'This paragraph belongs after the next one. Cut it with `dap`, go down with `}`, put it with `p`.',
      lines, cursor, keys: ['d', 'a', 'p', '}', 'p'],
    };
  }
  for (let row = 0; row < size; row += 1) lines[first + row] = OLD_PARAGRAPH[row] ?? '';
  return {
    goal: 'transform', goalText: 'Delete the paragraph marked OLD TEXT and one empty row next to it: `dap`.', lines, cursor, keys: ['d', 'a', 'p'],
  };
};

const bracketObject: Design = (rng, difficulty) => {
  if (difficulty === 3) {
    const { lines, span, col } = spanRep(rng, text => tagSpans(text, 3));
    const value = pick(rng, unlike(['Sign up', 'Contact', 'Read more', 'New books'], (lines[1] ?? '').slice(span.open + 1, span.close)));
    return {
      goal: 'transform', goalText: `The page should say "${value}" here. Change the text between the tags: \`cit\`.`, lines,
      cursor: { line: 1, col }, keys: ['c', 'i', 't', ...chars(value), '<Esc>'],
    };
  }
  const kind = difficulty === 1 ? '[' : '{';
  const { lines, col } = spanRep(rng, text => spansOf(text, kind, 3));
  return {
    goal: 'transform', goalText: `Start again with nothing in the ${kind === '[' ? 'square' : 'curly'} brackets: \`di${kind}\`.`,
    lines, cursor: { line: 1, col }, keys: ['d', 'i', kind],
  };
};

const quoteObject: Design = (rng, difficulty) => {
  if (difficulty === 3) {
    const list = pick(rng, QUOTED_LISTS);
    return {
      goal: 'transform', goalText: `All three should say "${list.to}". \`ci"\` finds the quotes from the start of the row; \`.\` repeats it.`, file: list.file,
      lines: list.rows, cursor: { line: 0, col: 0 }, keys: ['c', 'i', '"', ...chars(list.to), '<Esc>', 'j', '.', 'j', '.'],
    };
  }
  const { text, ...shown } = snippetRep(rng, difficulty === 1 ? SECRETS : CHANGED_QUOTES, row => quoteSpans(row, 3));
  return difficulty === 1
    ? { goal: 'transform', goalText: 'A secret has no place in this file. Empty the quotes with `di"`; the quotes stay.', ...shown, keys: ['d', 'i', '"'] }
    : { goal: 'transform', goalText: `It should say "${text}" in the quotes. Change what is there with \`ci"\`.`, ...shown, keys: ['c', 'i', '"', ...chars(text), '<Esc>'] };
};

// ---------------------------------------------------------------------------
// World 6: / ? n, * #, marks, v and <C-v>
// ---------------------------------------------------------------------------

/**
 * Tall enough that every search target is 3+ keys away by line number (NG with N >= 10): lines 1-9 cost two (3G),
 * and a find after that would beat a five-key search.
 */
const SEARCH_ROWS = 22;
/** Lines 10 and up: the first with a three-key NG. */
const FIRST_FAR_ROW = 9;
/** The last lines are a G (and a k) away. */
const SEARCH_BOTTOM_MARGIN = 2;
/** Search targets sit this far from the cursor: closer, a count on j or k and a find would tie or win. */
const SEARCH_DISTANCE = 10;

/** How often `needle` occurs in the buffer. */
function occurrencesIn(lines: readonly string[], needle: string): number {
  return lines.reduce((sum, text) => sum + text.split(needle).length - 1, 0);
}

/** Lowercase patterns of `length` letters on `row` and where they start, occurring `times` times in the whole buffer. */
function patterns(lines: readonly string[], row: number, times: number, length = 3): Array<{ pattern: string; col: number }> {
  const text = lines[row] ?? '';
  const letters = new RegExp(`^[a-z]{${length}}$`);
  return [...text].flatMap((_, col) => {
    const pattern = text.slice(col, col + length);
    return letters.test(pattern) && occurrencesIn(lines, pattern) === times ? [{ pattern, col }] : [];
  });
}

/** Where `keys` leave the cursor, from `cursor` on `lines`; null when a key fails. */
function landing(lines: readonly string[], cursor: { line: number; col: number }, keys: readonly Key[]): string | null {
  let state = engine.init(lines, cursor);
  for (const key of keys) {
    const result = engine.step(state, key);
    if (result.error !== null) return null;
    state = result.state;
  }
  return `${state.cursor.line}:${state.cursor.col}`;
}

/** Every place a literal pattern starts, in buffer order. */
function matchesOf(lines: readonly string[], pattern: string): Array<{ line: number; col: number }> {
  return lines.flatMap((text, line) => {
    const found: Array<{ line: number; col: number }> = [];
    for (let col = text.indexOf(pattern); col >= 0; col = text.indexOf(pattern, col + 1)) found.push({ line, col });
    return found;
  });
}

const before = (a: { line: number; col: number }, b: { line: number; col: number }): boolean =>
  a.line < b.line || (a.line === b.line && a.col < b.col);

/**
 * The shortest search that reaches the same square in fewer keys than `keys`, or null: either direction: either direction, any pattern of letters and
 * spaces in the buffer, then n or N as often as the keys allow. Matches wrap round the buffer, as Vim's search does.
 * Uniqueness of one pattern proves nothing: a shorter one, or ? wrapping round, can get there first.
 */
function shorterSearch(lines: readonly string[], cursor: { line: number; col: number }, keys: readonly Key[]): Key[] | null {
  const target = landing(lines, cursor, keys);
  let best: Key[] | null = null;
  const tried = new Set<string>();
  for (let length = 1; length + 2 < keys.length; length += 1) {
    for (const text of lines) {
      for (let col = 0; col + length <= text.length; col += 1) {
        const pattern = text.slice(col, col + length);
        if (!/^[A-Za-z ]+$/.test(pattern) || tried.has(pattern)) continue;
        tried.add(pattern);
        const matches = matchesOf(lines, pattern);
        const total = matches.length;
        // Index of the first match after the cursor (forward) and the last one before it (backward), wrapping.
        const after = matches.findIndex(match => before(cursor, match));
        const forward = after < 0 ? 0 : after;
        const notBefore = matches.findIndex(match => !before(match, cursor));
        const backward = ((notBefore < 0 ? total : notBefore) - 1 + total) % total;
        const budget = keys.length - (length + 2);
        for (const [direction, start, step] of [['/', forward, 1], ['?', backward, -1]] as const) {
          for (let repeats = 0; repeats < budget; repeats += 1) {
            for (const sign of [step, -step]) {
              const index = (((start + sign * repeats) % total) + total) % total;
              const match = matches[index];
              const route: Key[] = [direction, ...chars(pattern), '<CR>', ...Array<Key>(repeats).fill(sign === step ? 'n' : 'N')];
              if (match !== undefined && `${match.line}:${match.col}` === target && route.length < (best ?? keys).length) best = route;
              if (repeats === 0) break;
            }
          }
        }
      }
    }
  }
  return best;
}

const MAX_SEARCH_DRAWS = 40;

/** The whole word around a cell. */
function wordAt(text: string, col: number): string {
  return `${/\w*$/.exec(text.slice(0, col))?.[0] ?? ''}${/^\w*/.exec(text.slice(col))?.[0] ?? ''}`;
}

/** Says what a search route does, so the prompt always matches the par: the word to find, and how little of it is enough. */
function searchText(design: Pick<RepDesign, 'lines' | 'cursor'>, route: readonly Key[]): string {
  const [line = 0, col = 0] = (landing(design.lines, design.cursor, route) ?? '0:0').split(':').map(Number);
  const word = wordAt(design.lines[line] ?? '', col);
  const close = route.indexOf('<CR>');
  const pattern = route.slice(1, close).join('');
  const again = route.slice(close + 1);
  const repeat = again.length === 0 ? '' : `, then \`${again.join('')}\``;
  const search = `earch ${route[0] === '?' ? 'back up ' : ''}for "${pattern}" with \`${route[0]}\`${repeat}.`;
  return word === '' || word === pattern ? `S${search}` : `Find the word "${word}". A part of it is enough: s${search}`;
}

const searchPattern: Design = (rng, difficulty) => {
  // The n rep is redrawn until n is the shortest way; plain searches take the shortest search there is.
  let design: RepDesign | null = null;
  for (let draw = 0; draw < MAX_SEARCH_DRAWS; draw += 1) {
    const next = searchDraw(rng, difficulty);
    if (next === null) continue;
    design = next;
    if (difficulty !== 3 || shorterSearch(next.lines, next.cursor, next.keys) === null) break;
  }
  if (design === null) throw new Error(`search: no rep in ${MAX_SEARCH_DRAWS} draws`);
  const shortest = shorterSearch(design.lines, design.cursor, design.keys);
  return { ...design, keys: shortest ?? design.keys, goalText: searchText(design, shortest ?? design.keys) };
};

function searchDraw(rng: Rng, difficulty: Difficulty): RepDesign | null {
  const lines = corpusLines(rng, SEARCH_ROWS);
  const cursor = { line: difficulty === 2 ? SEARCH_ROWS - 1 : 0, col: int(rng, 0, 8) };
  if (difficulty === 3) {
    // Found three times below the cursor, aiming at the middle one: / lands on the first and n goes on. (With two,
    // ? would wrap straight to the second in fewer keys.)
    const rows = Array.from({ length: SEARCH_ROWS - 4 }, (_, index) => index + 4);
    // Two letters, so /xy<CR>n is five keys: a line jump and a find (19Gfp) only ties it.
    const thrice = rows.flatMap(row => patterns(lines, row, 3, 2).map(entry => ({ ...entry, row })));
    const choice = thrice.length > 0 ? pick(rng, thrice) : undefined;
    if (choice === undefined || lines.slice(0, 4).some(text => text.includes(choice.pattern))) return null;
    // The second match is out of reach of a count on j (9j) and a find.
    const second = matchesOf(lines, choice.pattern)[1]?.line ?? 0;
    if (second < Math.max(SEARCH_DISTANCE, FIRST_FAR_ROW) || second >= SEARCH_ROWS - SEARCH_BOTTOM_MARGIN) return null;
    return {
      goal: 'reach', goalText: '', lines,
      cursor, keys: ['/', ...chars(choice.pattern), '<CR>', 'n'],
    };
  }
  const back = difficulty === 2;
  // Rows far enough away that hold a pattern found nowhere else in the buffer.
  const rows = Array.from({ length: SEARCH_ROWS }, (_, index) => index)
    .filter(row => row >= FIRST_FAR_ROW && row < SEARCH_ROWS - SEARCH_BOTTOM_MARGIN);
  const far = rows.filter(row => Math.abs(row - (back ? SEARCH_ROWS - 1 : 0)) >= SEARCH_DISTANCE);
  const found = far.flatMap(row => patterns(lines, row, 1).filter(entry => entry.col > 2).map(entry => ({ ...entry, row })));
  if (found.length === 0) return null;
  const choice = pick(rng, found);
  return {
    goal: 'reach', goalText: '', lines,
    cursor, keys: [back ? '?' : '/', ...chars(choice.pattern), '<CR>'],
  };
}

const searchWord: Design = (rng, difficulty) => {
  const program = pick(rng, RENAMES);
  const word = program.from;
  const lines = program.rows.map(row => row.replaceAll('@', word));
  const places = matchesOf(lines, word);
  const [first, second, third] = places;
  if (first === undefined || second === undefined || third === undefined || places.length !== 3) throw new Error(`${program.file} must name ${word} three times`);
  if (difficulty === 3) {
    return {
      goal: 'transform', goalText: `Rename "${word}" to "${program.to}": \`*\` finds the next one, \`ciw\` changes it, then \`n\` and \`.\` for each one left.`,
      file: program.file, lines, cursor: first, keys: ['*', 'c', 'i', 'w', ...chars(program.to), '<Esc>', 'n', '.', 'n', '.'],
    };
  }
  const forward = difficulty === 1;
  return {
    goal: 'reach', goalText: forward ? `Where is "${word}" used next? \`*\` jumps there.` : `Where was "${word}" named before this? \`#\` jumps back.`,
    file: program.file, lines, cursor: forward ? pick(rng, [first, second]) : pick(rng, [second, third]), keys: [forward ? '*' : '#'],
  };
};

const MARK_ROWS = 16;

const markJump: Design = (rng, difficulty) => {
  const lines = corpusLines(rng, MARK_ROWS);
  if (difficulty === 3) {
    // Lines from the mark down to here: further than a count on k reaches in three keys.
    const top = int(rng, 1, 3);
    return {
      goal: 'transform', goalText: "Delete every row from mark a down to this one: `d'a`.", lines,
      cursor: { line: top, col: int(rng, 2, 12) }, setup: ['m', 'a', '1', '1', 'j'], keys: ['d', "'", 'a'],
    };
  }
  const row = int(rng, 9, 12);
  const words = stops(lines[row] ?? '', 'w', 0);
  const col = words[int(rng, 2, Math.max(2, words.length - 2))] ?? 6;
  const exact = difficulty === 1;
  return {
    goal: 'reach', goalText: exact ? 'Jump back to the exact place of mark a: `` `a ``.' : "Jump back to the row of mark a: `'a`.", lines,
    cursor: { line: row, col }, setup: ['m', 'a', 'g', 'g'], keys: exact ? ['`', 'a'] : ["'", 'a'],
  };
};

const BLOCK_PREFIX = '- ';
/** Rows of these files can be switched off with //. */
const SLASH_FILE = /\.js$/;

const visualSelect: Design = (rng, difficulty) => {
  if (difficulty === 1) {
    return {
      goal: 'transform', goalText: 'Take the ">" off the first three rows at once: `Ctrl-v`, `jj`, `d`.', file: 'reply.txt',
      lines: pick(rng, QUOTED_MAIL), cursor: { line: 0, col: 0 }, keys: ['<C-v>', 'j', 'j', 'd'],
    };
  }
  if (difficulty === 2) {
    const lines = corpusLines(rng, 5, entry => SLASH_FILE.test(entry.file));
    return {
      goal: 'transform', goalText: 'Switch off the first three rows with "// " before each: `Ctrl-v`, `jj`, `I`, type it once, then `Esc`.', lines,
      cursor: { line: 0, col: 0 }, keys: ['<C-v>', 'j', 'j', 'I', '/', '/', ' ', '<Esc>'],
    };
  }
  const lines = corpusLines(rng, 5, prose).map((text, row) => (row < 4 ? `${BLOCK_PREFIX}${text}` : text));
  return {
    goal: 'transform', goalText: `These four are sentences, not a list. Cut the "${BLOCK_PREFIX}" off all of them: \`Ctrl-v\`, \`3j\`, \`l\`, \`d\`.`, lines,
    cursor: { line: 0, col: 0 }, keys: ['<C-v>', '3', 'j', 'l', 'd'],
  };
};

const substituteAll: Design = (rng, difficulty) => {
  const { file, why, from, to, lines } = pick(rng, SWAPS);
  const typed = [':', '%', 's', '/', ...chars(from), '/', ...chars(to), '/', 'g', '<CR>'];
  return {
    goal: 'transform', file, lines, cursor: { line: difficulty === 1 ? 0 : int(rng, 0, 2), col: 0 }, keys: typed,
    goalText: difficulty === 1 ? `${why}: every "${from}" becomes "${to}". Type \`:%s/${from}/${to}/g\`, then \`Enter\`.`
      : `${why}. Turn every "${from}" in the file into "${to}" with one command.`,
  };
};

const INDENTED = /^ {2}/;
const indent: Design = (rng, difficulty) => {
  const { file, lines } = pick(rng, BLOCKS);
  if (difficulty === 3) {
    return {
      goal: 'transform', goalText: 'The three rows in the middle belong inside. Move them all in: `>2j`.', file,
      lines: lines.map(row => row.replace(INDENTED, '')), cursor: { line: 1, col: 0 }, keys: ['>', '2', 'j'],
    };
  }
  const row = int(rng, 1, 3);
  if (difficulty === 1) {
    return {
      goal: 'transform', goalText: 'This row belongs inside, like the rows next to it. Move it in with `>>`.', file,
      lines: lines.map((text, index) => index === row ? text.replace(INDENTED, '') : text), cursor: { line: row, col: 0 }, keys: ['>', '>'],
    };
  }
  return {
    goal: 'transform', goalText: 'This row stands too far in. Move it out with `<<`.', file,
    lines: lines.map((text, index) => index === row ? `  ${text}` : text), cursor: { line: row, col: 4 }, keys: ['<', '<'],
  };
};

const letterCase: Design = (rng, difficulty) => {
  if (difficulty === 1) {
    const lines = corpusLines(rng, 3, prose);
    const text = lines[1] ?? '';
    lines[1] = `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
    return { goal: 'transform', goalText: 'A sentence starts with a capital. `~` switches the letter you stand on.', lines, cursor: { line: 1, col: 0 }, keys: ['~'] };
  }
  if (difficulty === 2) {
    const { file, name, lines } = pick(rng, CONSTANTS);
    const col = lines[0].indexOf('@') + int(rng, 1, name.length - 2);
    return {
      goal: 'transform', goalText: `The other rows call it ${name.toUpperCase()}, and a program sees the difference. Turn this word to capitals with \`gUiw\`.`, file,
      lines: lines.map(row => row.replace('@', name)), cursor: { line: 0, col }, keys: ['g', 'U', 'i', 'w'],
    };
  }
  const { file, word, lines } = pick(rng, SHOUTED);
  return {
    goal: 'transform', goalText: `No need to shout "${word}". Turn it to small letters with \`guiw\`.`, file, lines,
    cursor: { line: 1, col: lines[1].indexOf(word) + int(rng, 1, word.length - 2) }, keys: ['g', 'u', 'i', 'w'],
  };
};

const join: Design = (rng, difficulty) => {
  const { file, before, parts, after } = pick(rng, CUT_ROWS);
  const [first, second, third] = parts;
  const lines = difficulty === 1 ? [before, first, `${second} ${third.trimStart()}`, after] : [before, first, second, third, after];
  return {
    goal: 'transform', file, lines, cursor: { line: 1, col: int(rng, 0, 4) }, keys: repeat('J', difficulty === 1 ? 1 : 2),
    goalText: difficulty === 1 ? 'This sentence is cut in two. Join the next row to it with `J`.' : 'This was one row once. Join the next two rows to it: `J` twice.',
  };
};

const countUp: Design = (rng, difficulty) => {
  const one = difficulty === 1;
  const { file, why, lines, by } = pick(rng, COUNTERS.filter(entry => (entry.by === 1) === one));
  const key = by > 0 ? '<C-a>' : '<C-x>';
  const steps = Math.abs(by);
  return {
    goal: 'transform', file, lines, cursor: { line: 1, col: difficulty === 3 ? 2 : 0 }, keys: [...(steps > 1 ? chars(String(steps)) : []), key],
    goalText: one ? `${why}: add one to the number on this row. \`Ctrl-a\` finds it by itself.`
      : `${why}. ${by > 0 ? '`Ctrl-a` adds' : '`Ctrl-x` takes away'}; the number you type first says how much: \`${steps}\`.`,
  };
};

/** Runs the macro on every row but the first, which the recording itself mends. */
const macroRun: Design = (rng, difficulty) => {
  if (difficulty === 1) {
    const { file, why, rows, end } = pick(rng, UNENDED);
    const left = rows.length - 1;
    return {
      goal: 'transform', file, lines: [...rows], cursor: { line: 0, col: 0 }, keys: [String(left), '@', 'a'],
      setup: ['q', 'a', 'A', ...chars(end), '<Esc>', 'j', 'q'],
      goalText: `${why}. Macro a adds it and goes down a row. Run it on the ${left} rows left: \`${left}@a\`.`,
    };
  }
  const run = (rows: readonly string[]): readonly Key[] => ['j', 'q', String(rows.length - 1), '@', 'a'];
  if (difficulty === 2) {
    const { file, why, rows, before, after } = pick(rng, UNWRAPPED);
    return {
      goal: 'transform', file, lines: [...rows], cursor: { line: 0, col: 0 },
      keys: ['q', 'a', 'I', ...chars(before), '<Esc>', 'A', ...chars(after), '<Esc>', ...run(rows)],
      goalText: `${why}. Record the first row: \`qa\`, mend it, \`j\`, \`q\`. Then \`${rows.length - 1}@a\`.`,
    };
  }
  const { file, why, rows, between, end } = pick(rng, PAIRS);
  return {
    goal: 'transform', file, lines: [...rows], cursor: { line: 0, col: 0 },
    keys: ['q', 'a', 'I', '"', '<Esc>', 'e', 'a', ...chars(between), '<Esc>', 'A', ...chars(end), '<Esc>', ...run(rows)],
    goalText: `${why}. Mend one row while you record it, then let it do the rest.`,
  };
};

const DESIGNS: Readonly<Record<SkillId, Design>> = {
  'motion.hjkl': hjkl, 'motion.count': count, 'motion.word': word, 'motion.line': line, 'motion.WORD': bigWord,
  'edit.x': deleteChar, 'edit.r': replaceChar, 'edit.dd': deleteLine, 'edit.undo': undo, 'edit.dot': dot,
  'mode.insert': insert, 'mode.append': append, 'mode.edges': edges, 'mode.open': open, 'mode.open-above': openAbove, 'edit.D': deleteToEnd,
  'motion.find': find, 'motion.find-repeat': findRepeat, 'motion.find-back': findBack, 'motion.paragraph': paragraph, 'motion.file': file, 'motion.match': match,
  'operator.d': deleteMotion, 'operator.y': yankPut, 'register.named': register, 'operator.c': change, 'edit.lines': lineCopy,
  'textobj.word': wordObject, 'textobj.paren': parenObject, 'textobj.paragraph': paragraphObject,
  'textobj.bracket': bracketObject, 'textobj.quote': quoteObject,
  'search.pattern': searchPattern, 'search.word': searchWord, 'mark.jump': markJump, 'visual.select': visualSelect,
  'ex.substitute': substituteAll, 'edit.indent': indent, 'edit.case': letterCase, 'edit.join': join, 'edit.number': countUp, 'macro.run': macroRun,
};

export function hasGenerator(skill: SkillId): boolean {
  return Object.hasOwn(DESIGNS, skill);
}

/** The few snippets come up again and again: each is searched once. Only answers of a pure function are kept. */
const solved = new Map<string, readonly Key[] | null>();
function shorterWay(rep: DrillRep): readonly Key[] | null {
  const { startLines, startCursor, solution, goals, par } = rep.level;
  const task = JSON.stringify([rep.skill, startLines, startCursor, solution, goals]);
  const known = solved.get(task);
  if (known !== undefined) return known;
  const keys = solve(rep.level, { maxKeys: par - 1 })?.keys ?? null;
  if (solved.size >= MAX_SOLVED) solved.clear();
  solved.set(task, keys);
  return keys;
}

/**
 * Deterministic: the same skill, seed and difficulty always give the same rep. Every rep the solver can
 * afford (`solverAffordable`) is checked with the solver (a few ms) and redrawn from the same stream
 * while a shorter route exists, so its par is the best. Typed-text reps are longer (the solver cannot type), and
 * setup reps start from a state the solver cannot load; drills.test.ts covers those.
 */
export function generateRep(skill: SkillId, seed: number, difficulty: Difficulty): DrillRep {
  const design = DESIGNS[skill];
  if (design === undefined) throw new Error(`No drill generator for ${skill}`);
  const rng = createRng((seed + difficulty * DIFFICULTY_STREAM) >>> 0);
  let rep = buildRep(skill, difficulty, seed, design(rng, difficulty));
  if (!solverAffordable(rep)) return rep;
  for (let attempt = 0; attempt < MAX_REDRAWS; attempt += 1) {
    const shorter = shorterWay(rep);
    if (shorter === null) return rep;
    rep = attempt + 1 < MAX_REDRAWS ? buildRep(skill, difficulty, seed, design(rng, difficulty))
      : { ...rep, level: { ...rep.level, par: shorter.length, solution: shorter } };
  }
  return rep;
}
