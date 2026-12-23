import type { Stage } from '@escape/world';
import { stageCommands } from '../session.js';

/** `?` opens help, except where the stage teaches or accepts it as Vim's backward search. */
export function helpKeyFor(stage: Stage): '?' | ':h' {
  const searches = stageCommands(stage).includes('?') && (stage.allowedCommands?.includes('?') ?? true);
  return searches ? ':h' : '?';
}
