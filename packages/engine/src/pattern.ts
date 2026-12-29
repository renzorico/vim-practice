/**
 * Vim's pattern language ("magic", its default), as `/`, `?`, `n`, `*` and `:s` read it, on top of JavaScript's.
 * Patterns here stay inside one row. What is not covered (`\v`, `\zs`, `\n`, `~`…) is refused, never read as something else.
 */
const KEYWORD = String.raw`[\p{L}\p{N}_]`;
/** `\s`, `\d`… : the classes Vim and this engine agree on. */
const CLASSES: Readonly<Record<string, string>> = {
  s: '[ \\t]', S: '[^ \\t]', d: '[0-9]', D: '[^0-9]', w: '[0-9A-Za-z_]', W: '[^0-9A-Za-z_]', a: '[A-Za-z]', A: '[^A-Za-z]',
  l: '[a-z]', L: '[^a-z]', u: '[A-Z]', U: '[^A-Z]', x: '[0-9A-Fa-f]', X: '[^0-9A-Fa-f]', k: KEYWORD, t: '\\t',
};
const literal = (char: string): string => char.replace(/[\\^$.*+?()[\]{}|/]/u, '\\$&');

export type Compiled = { readonly regex: RegExp } | { readonly problem: string };
const refused = (what: string): Compiled => ({ problem: `This game does not read ${what} in a pattern` });

/** `[a-z]`, `[^,]`: up to its closing bracket, which may also come first as a letter. Null: a lone `[`, which is only a letter. */
function readSet(pattern: string, open: number): { readonly source: string; readonly next: number } | null {
  let at = open + 1;
  const negated = pattern[at] === '^';
  if (negated) at += 1;
  let source = '';
  for (const first = at; at < pattern.length; at += 1) {
    const char = pattern[at] ?? '';
    if (char === ']' && at > first) return { source: `[${negated ? '^' : ''}${source}]`, next: at + 1 };
    const escaped = char === '\\' ? pattern[at + 1] : undefined;
    if (escaped === 't') { source += '\\t'; at += 1; }
    else if (escaped !== undefined && '\\]^-'.includes(escaped)) { source += `\\${escaped}`; at += 1; }
    else source += /[\\[\]^&]/u.test(char) ? `\\${char}` : char;
  }
  return null;
}

/** `\{2,3}`, `\{-}` : how often, and whether as few as possible. */
function readTimes(pattern: string, from: number): { readonly source: string; readonly next: number } | null {
  const match = /^(-?)(\d*)(,?)(\d*)\\?\}/u.exec(pattern.slice(from));
  if (match === null) return null;
  const [all, few, least, comma, most] = match;
  const times = least === '' && most === '' ? '*' : comma === '' ? `{${least}}` : `{${least === '' ? '0' : least},${most}}`;
  return { source: times + (few === '' ? '' : '?'), next: from + all.length };
}

function compile(pattern: string): Compiled {
  let source = '';
  let ignoreCase = false;
  let depth = 0;
  /** At the start of a branch: here `^` ties to the row's start, and `*` is only a letter. */
  let starts = true;
  const repeat = (times: string): void => { source += times; };
  for (let at = 0; at < pattern.length;) {
    const char = String.fromCodePoint(pattern.codePointAt(at) ?? 0);
    const next = pattern[at + 1];
    const wasStart: boolean = starts;
    starts = false;
    if (char === '\\') {
      if (next === undefined) return refused('a \\ at the end');
      at += 2;
      if (next === '<') { source += `(?<!${KEYWORD})(?=${KEYWORD})`; starts = wasStart; }
      else if (next === '>') source += `(?<=${KEYWORD})(?!${KEYWORD})`;
      else if (next === '(') { source += '('; depth += 1; starts = true; }
      else if (next === ')') { if (depth === 0) return { problem: 'E55: Unmatched \\)' }; source += ')'; depth -= 1; }
      else if (next === '|') { source += '|'; starts = true; }
      else if (next === '+' || next === '=' || next === '?' || next === '{') {
        if (wasStart) return { problem: `E64: \\${next} follows nothing` };
        const times = next === '{' ? readTimes(pattern, at) : { source: next === '+' ? '+' : '?', next: at };
        if (times === null) return { problem: 'E554: Syntax error in \\{...}' };
        repeat(times.source);
        at = times.next;
      } else if (next === 'c' || next === 'C') { ignoreCase = next === 'c'; starts = wasStart; }
      else if (CLASSES[next] !== undefined) source += CLASSES[next];
      else if (/[A-Za-z0-9%&@_]/u.test(next)) return refused(`\\${next}`);
      else source += literal(next);
      continue;
    }
    if (char === '[') {
      const set = readSet(pattern, at);
      if (set !== null) { source += set.source; at = set.next; continue; }
    }
    at += char.length;
    const rest = pattern.slice(at);
    if (char === '.') source += '.';
    else if (char === '*' && !wasStart) repeat('*');
    else if (char === '^' && wasStart) { source += '^'; starts = true; }
    else if (char === '$' && (rest === '' || rest.startsWith('\\)') || rest.startsWith('\\|'))) source += '$';
    else if (char === '~') return refused('~');
    else source += literal(char);
  }
  if (depth > 0) return { problem: 'E54: Unmatched \\(' };
  try { return { regex: new RegExp(source, `gu${ignoreCase ? 'i' : ''}`) }; }
  catch { return { problem: `E486: Pattern not found: ${pattern}` }; }
}

/** Searches ask for the same pattern row after row. */
let last: { readonly pattern: string; readonly compiled: Compiled } | null = null;
export function compilePattern(pattern: string): Compiled {
  if (last?.pattern !== pattern) last = { pattern, compiled: compile(pattern) };
  return last.compiled;
}

export interface Match { readonly at: number; readonly length: number }
/** Where a pattern stands in a row, left to right, without overlaps: Vim looks on from the end of each match. */
export function matchesIn(text: string, pattern: string): readonly Match[] {
  const compiled = compilePattern(pattern);
  return 'problem' in compiled ? [] : [...text.matchAll(compiled.regex)].map(match => ({ at: match.index, length: match[0].length }));
}

/** A piece of text as a pattern that finds only itself, as `*` writes it. */
export const asPattern = (text: string): string => text.replace(/[\\^$.*[\]~/]/gu, '\\$&');
