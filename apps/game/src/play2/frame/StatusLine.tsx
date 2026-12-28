import type { EngineState, Mode } from '@escape/engine';
import { keyLabel } from '../keyLabel.js';

export const MODE_LABELS: Readonly<Record<Mode, string>> = {
  normal: 'NORMAL', insert: 'INSERT', visual: 'VISUAL', 'visual-line': 'V-LINE',
  'visual-block': 'V-BLOCK', 'operator-pending': 'PENDING', 'command-line': 'COMMAND',
};
/** Modes that need no name on the screen: the player is in them all the time, or for one key. */
const QUIET_MODES: ReadonlySet<Mode> = new Set(['normal', 'operator-pending', 'command-line']);

interface StatusLineProps {
  readonly engine: EngineState;
  readonly prompt: string | null;
  readonly helpKey: '?' | ':h';
  /** A page of text prints its own `-- INSERT --`. */
  readonly page?: boolean;
  readonly helpCommand?: string | null | undefined;
  readonly onOpenHelp?: (() => void) | undefined;
  readonly onOpenMenu?: (() => void) | undefined;
  /** Given only while a hint is worth offering. */
  readonly onAskHint?: (() => void) | undefined;
}
/** The two bottom corners: what Vim is waiting for, only while it waits, and the way to help. */
export function StatusLine({ engine, prompt, helpKey, page = false, helpCommand, onOpenHelp, onOpenMenu, onAskHint }: StatusLineProps) {
  const command = helpCommand ?? (engine.mode === 'command-line' ? engine.commandLine : null);
  const pending = engine.pendingKeys.map(keyLabel).join('');
  const named = !page && !QUIET_MODES.has(engine.mode);
  return <footer className="play-corners">
    <div className="vim-line" data-empty={command === null && !pending && !named}>
      {named && <span className={`status-mode status-mode--${engine.mode}`}>{MODE_LABELS[engine.mode]}</span>}
      {command !== null ? <output aria-label="Command line">{command}</output>
        : <output aria-label="Pending keys" aria-live="off">{pending}</output>}
      {prompt && <span className="pending-prompt">{prompt}</span>}
    </div>
    <div className="play-corners__help">
      {onAskHint && <button className="status-hint" tabIndex={-1} onClick={onAskHint} onMouseDown={event => event.preventDefault()}>stuck? <kbd>:hint</kbd></button>}
      {onOpenHelp && <button className="help-button" tabIndex={-1} onClick={onOpenHelp} onMouseDown={event => event.preventDefault()}><kbd>{helpKey}</kbd> help</button>}
      {onOpenMenu && <button className="menu-button" tabIndex={-1} aria-label="Menu" onClick={onOpenMenu} onMouseDown={event => event.preventDefault()}><kbd>:menu</kbd></button>}
    </div>
  </footer>;
}
