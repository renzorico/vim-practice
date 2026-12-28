import type { EngineError } from '@escape/engine';
import { keyLabel } from './keyLabel.js';

/** The engine words its refusals for a Vim user, naming the command last. These put them in a beginner's words. */
const REWORDED: readonly (readonly [prefix: string, say: (command: string) => string])[] = [
  ['Unknown command: ', keys => `${keyLabel(keys)} does nothing here.`],
  ['Command not available yet: ', command => `You learn ${keyLabel(command)} later.`],
  ['No text object: ', object => `There is nothing here for ${object} to take.`],
  ['Unknown text object: ', object => `${object} does nothing here.`],
  ['E486: Pattern not found: ', text => `No ${text} to be found.`],
  ['Pattern not found: ', text => `No ${text} to be found.`],
  ['E492: Not an editor command: ', command => `:${command} is not a command.`],
];
const BY_CODE: Partial<Readonly<Record<EngineError['code'], string>>> = {
  'nothing-to-undo': 'Nothing to undo.',
  'empty-register': 'Nothing is recorded there yet. Record first: qa, your keys, q.',
  'no-previous-search': 'Search for something first: / then the text, then Enter.',
};

export function plainError(error: EngineError): string {
  const known = BY_CODE[error.code];
  if (known) return known;
  for (const [prefix, say] of REWORDED) if (error.message.startsWith(prefix)) return say(error.message.slice(prefix.length));
  return error.message;
}
