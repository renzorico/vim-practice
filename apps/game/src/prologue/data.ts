import type { WorldId } from '@escape/world';

export const CAPTIONS = [
  'Once, someone wrote a world.',
  'Every tree, every house, every road:\na letter on a page.',
  'They called it Folio, and wrote\na little more of it every night.',
  'Then one night the sky went black.\nThe writer never came back.',
  'Now something grey walks the land.\nIt deletes it, one row at a time.',
  "You are Tilde. You live on the last row.\nIt's coming your way.",
  "Find the Scribe. Make them save the world\nbefore there's nothing left to save.",
  "You move the way text moves: with keys.\nYou'll learn each one when you need it.",
] as const;
export const CHARACTERS_PER_SECOND = 45;
export const WORLDS: readonly WorldId[] = ['margin', 'lowlands', 'quarry', 'wordwood', 'copper-port', 'library', 'echo-caves', 'last-page'];
export const WORLD_WHY: Readonly<Record<WorldId, string>> = {
  margin: "Home. What's left of it.", lowlands: 'The Lighthouse has to be warned.\nBehind you, your village is going blank.',
  quarry: 'The Scribe is two nights ahead.\nBehind you, there is no sea any more.', wordwood: 'The Scribe is one night ahead.\nBehind you, the quarry has gone quiet.',
  'copper-port': 'The Scribe was here this morning.\nBehind you, the wood is a blank page.', library: 'The Scribe is in this building.\nSo is the Unwriter.',
  'echo-caves': "The Scribe's study is down here, in the dark.\nAbove you, the library goes, shelf by shelf.", 'last-page': 'It is taking the page from the bottom up.',
};
export function goalLine(world: WorldId): string {
  return (world === 'last-page' || world === 'margin') ? 'Find the Scribe' : `World ${WORLDS.indexOf(world)} of 6 · Find the Scribe`;
}

/** Said on the play screen all the way: the one goal, and how close it has come. */
const TRAIL: Partial<Readonly<Record<WorldId, string>>> = {
  lowlands: 'three nights ahead', quarry: 'two nights ahead', wordwood: 'one night ahead',
  'copper-port': 'here this morning', library: 'in this building', 'echo-caves': 'down here, somewhere',
};
export function trailLine(world: WorldId): string {
  if (world === 'last-page') return 'Save the last page';
  const trail = TRAIL[world];
  return trail ? `Find the Scribe: ${trail}` : 'Find the Scribe';
}
