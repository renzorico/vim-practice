import type { HelpKey } from './keys.js';

/** The reference is grouped by what the player wants to do, in the order a beginner needs it. */
const GROUPS: readonly { readonly title: string; readonly keys: readonly string[] }[] = [
  { title: 'Move', keys: ['h', 'j', 'k', 'l', '3l'] },
  { title: 'Jump', keys: ['w', 'b', 'e', 'W', 'B', 'E', '0', '^', '$', 'gg', 'G', '{', '}', '%', '<C-d>', '<C-u>', 'f', 't', 'F', 'T', ';', ','] },
  { title: 'Fix', keys: ['x', 'r', '~', 'J', '<C-a>', '<C-x>', 'u', '<C-r>', '.'] },
  { title: 'Type', keys: ['i', 'a', 'I', 'A', 'o', 'O', '<Esc>'] },
  { title: 'Delete, change, copy', keys: ['d', 'dd', 'D', 'c', 'C', 'y', 'yy', 'p', 'P', '"', '>', '<', 'gU', 'gu'] },
  { title: 'How much to delete, change or copy', keys: ['iw', 'aw', 'ip', 'ap', 'i(', 'a(', 'ib', 'ab', 'i[', 'a[', 'i{', 'a{', 'iB', 'aB', 'i"', 'a"', "i'", "a'", 'it', 'at'] },
  { title: 'Find and replace', keys: ['/', '?', 'n', 'N', '*', '#', ':s'] },
  { title: 'Record and repeat', keys: ['q', '@'] },
  { title: 'Mark a place', keys: ['m', '`', "'"] },
  { title: 'Select', keys: ['v', 'V', '<C-v>'] },
  { title: 'Save and leave', keys: [':w', ':e!', ':q'] },
];

export interface KeyGroup { readonly title: string; readonly entries: readonly HelpKey[] }

/** Keys this stage teaches come first, under their own title; every other key stands with its kind. */
export function groupKeys(entries: readonly HelpKey[], newKeys: ReadonlySet<string>): readonly KeyGroup[] {
  const byKey = new Map(entries.map(entry => [entry.key, entry]));
  const pick = (keys: readonly string[], isNew: boolean): readonly HelpKey[] =>
    keys.flatMap(key => { const entry = byKey.get(key); return entry && newKeys.has(key) === isNew ? [entry] : []; });
  return [
    { title: 'New in this stage', entries: GROUPS.flatMap(group => pick(group.keys, true)) },
    ...GROUPS.map(group => ({ title: group.title, entries: pick(group.keys, false) })),
  ].filter(group => group.entries.length > 0);
}
