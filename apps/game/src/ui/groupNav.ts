const STEPS: Readonly<Record<string, 'next' | 'previous' | 'nextGroup' | 'previousGroup'>> = {
  j: 'next', ArrowDown: 'next', k: 'previous', ArrowUp: 'previous',
  l: 'nextGroup', ArrowRight: 'nextGroup', h: 'previousGroup', ArrowLeft: 'previousGroup',
};
export const isGroupKey = (key: string): boolean => key in STEPS;

/**
 * Where a key leads in lists set side by side: j and k go through every item in order, h and l to the same place in the
 * list beside. Stays put at either end. Lists hold only what may be chosen.
 */
export function stepInGroups<Item>(groups: readonly (readonly Item[])[], current: Item | null, key: string): Item | undefined {
  const lists = groups.filter(group => group.length > 0);
  const all = lists.flat();
  const step = STEPS[key];
  const at = current === null ? -1 : all.indexOf(current);
  if (step === undefined || at < 0) return all[0];
  if (step === 'next' || step === 'previous') return all[at + (step === 'next' ? 1 : -1)] ?? all[at];
  const group = lists.findIndex(list => list.includes(all[at] as Item));
  const beside = lists[group + (step === 'nextGroup' ? 1 : -1)];
  if (!beside) return all[at];
  return beside[Math.min(beside.length - 1, (lists[group] ?? []).indexOf(all[at] as Item))];
}
