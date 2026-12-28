import { useEffect, useRef, useState } from 'react';
import type { SoundMode } from '../../audio/settings.js';

interface GameMenuProps {
  readonly stageTitle: string;
  readonly sound: SoundMode;
  readonly stepNumbers: boolean;
  readonly onClose: () => void;
  readonly onRestart: () => void;
  readonly onSound: () => void;
  readonly onStepNumbers: () => void;
  readonly onHelp: () => void;
  readonly onTitle: () => void;
}
interface MenuItem { readonly label: string; readonly value?: string; readonly note?: string; readonly run: () => void }

/** The way out of a stage and the settings, over the dimmed map. It owns the keyboard while it is open. */
export function GameMenu({ stageTitle, sound, stepNumbers, onClose, onRestart, onSound, onStepNumbers, onHelp, onTitle }: GameMenuProps) {
  const items: readonly MenuItem[] = [
    { label: 'Resume', run: onClose },
    { label: 'Restart stage', note: 'You start this stage from the beginning.', run: onRestart },
    { label: 'Sound', value: sound, run: onSound },
    { label: 'Step numbers', value: stepNumbers ? 'on' : 'off', note: 'The numbers beside the map: how many steps away each row and column is.', run: onStepNumbers },
    { label: 'Keys', run: onHelp },
    { label: 'Main menu', note: 'Your game is saved at the start of this stage.', run: onTitle },
  ];
  const [choice, setChoice] = useState(0);
  const panel = useRef<HTMLElement>(null);
  const latest = useRef({ items, choice, onClose });
  latest.current = { items, choice, onClose };
  useEffect(() => { panel.current?.focus(); }, []);
  useEffect(() => {
    const handle = (event: KeyboardEvent): void => {
      if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
      const { items: shown, choice: at, onClose: close } = latest.current;
      const move = event.key === 'j' || event.key === 'ArrowDown' ? 1 : event.key === 'k' || event.key === 'ArrowUp' ? -1 : 0;
      if (move !== 0) setChoice(Math.max(0, Math.min(shown.length - 1, at + move)));
      else if (event.repeat) { /* A held Enter or Esc acts once. */ }
      else if (event.key === 'Escape' || event.key === 'q') close();
      else if (event.key === 'Enter' || event.key === ' ') shown[at]?.run();
      // Nothing typed here may reach the stage below, and Tab may not walk out of the menu.
      event.preventDefault(); event.stopImmediatePropagation();
    };
    window.addEventListener('keydown', handle, true);
    return () => window.removeEventListener('keydown', handle, true);
  }, []);
  return <section ref={panel} tabIndex={-1} className="play-panel play-card game-menu" role="dialog" aria-modal="true" aria-label="Menu">
    <h2>{stageTitle}</h2>
    <div className="game-menu__items">{items.map((item, index) => <button key={item.label} type="button" tabIndex={-1}
      aria-current={index === choice ? 'true' : undefined} onMouseEnter={() => setChoice(index)} onClick={item.run}>
      <span>{item.label}</span>{item.value && <span className="game-menu__value">{item.value}</span>}
    </button>)}</div>
    <p className="game-menu__note" aria-live="polite">{items[choice]?.note}</p>
    <p className="game-menu__keys"><kbd>j</kbd> <kbd>k</kbd> choose · <kbd>Enter</kbd> select · <kbd>Esc</kbd> resume</p>
  </section>;
}
