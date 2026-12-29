import { useEffect, useRef, useState, type ReactNode } from 'react';

export interface ChoiceItem { readonly label: string; readonly value?: string; readonly note?: string; readonly run: () => void }

/** A short list of choices over a dimmed screen. It owns the keyboard while it is open. */
export function ChoiceMenu({ title, label, items, leave, onClose, children }: {
  readonly title: string; readonly label: string; readonly items: readonly ChoiceItem[];
  /** What Esc does, in a word or two. */
  readonly leave: string; readonly onClose: () => void; readonly children?: ReactNode;
}) {
  const [picked, setChoice] = useState(0);
  const choice = Math.min(picked, items.length - 1);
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
      // Nothing typed here may reach the screen below, and Tab may not walk out of the menu.
      event.preventDefault(); event.stopImmediatePropagation();
    };
    window.addEventListener('keydown', handle, true);
    return () => window.removeEventListener('keydown', handle, true);
  }, []);
  return <section ref={panel} tabIndex={-1} className="play-panel play-card game-menu" role="dialog" aria-modal="true" aria-label={label}>
    <h2>{title}</h2>
    <div className="game-menu__items">{items.map((item, index) => <button key={item.label} type="button" tabIndex={-1}
      aria-current={index === choice ? 'true' : undefined} onMouseEnter={() => setChoice(index)} onClick={item.run}>
      <span>{item.label}</span>{item.value && <span className="game-menu__value">{item.value}</span>}
    </button>)}</div>
    <p className="game-menu__note" aria-live="polite">{items[choice]?.note}</p>
    {children}
    <p className="game-menu__keys"><kbd>j</kbd> <kbd>k</kbd> choose · <kbd>Enter</kbd> select · <kbd>Esc</kbd> {leave}</p>
  </section>;
}
