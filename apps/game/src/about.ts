/** Who made the game, and where a player says that something is wrong. */
export const AUTHOR = 'Renzo Rico';
export const SOURCE_URL = 'https://github.com/renzorico/vim-practice';
/** Copied from the public folder; beside the page, whatever folder the game is served from. */
export const LICENCES_URL = './licences.txt';
export const PRIVACY_URL = './privacy.txt';

/** An address has a limit, and the message is only a start: the player reads and edits it before it is sent. */
const MAX_ERROR_LENGTH = 300;

/** A new report on GitHub, already begun. Nothing is sent until the player sends it. */
export function reportUrl(about: { readonly stage?: string; readonly error?: string } = {}): string {
  const body = [
    'What happened?', '', '', 'What did you expect?', '', '', 'Your browser and computer:', '',
    ...(about.stage ? ['', `Stage: ${about.stage}`] : []),
    ...(about.error ? ['', `The game says: ${about.error.slice(0, MAX_ERROR_LENGTH)}`] : []),
  ].join('\n');
  return `${SOURCE_URL}/issues/new?${new URLSearchParams({ title: about.error ? 'The game stopped' : 'A problem in the game', body }).toString()}`;
}

/** Opens a page in a new tab, so the game stays where it is. */
export function openTab(url: string): void { window.open(url, '_blank', 'noopener'); }
