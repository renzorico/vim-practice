import { KeyFace } from '../../ui/KeyFace.js';
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { keyLabel } from '../keyLabel.js';
import { parseMarked } from '../notebook/pageModel.js';
import { nextSpot, type Step } from './gridNav.js';
import { groupKeys } from './groups.js';
import type { HelpKey } from './keys.js';

const STEPS: Readonly<Record<string, Step>> = {
  h: 'left', j: 'down', k: 'up', l: 'right', ArrowLeft: 'left', ArrowDown: 'down', ArrowUp: 'up', ArrowRight: 'right',
};
/** Up to here everything on the right is drawn larger: there is room. */
const FEW_KEYS = 20;
const KEY_BUTTONS = 'button[data-key]';

/** The mouse chooses through focus as well, so the lit key is always the focused one. */
const focusKey = (event: MouseEvent<HTMLElement>): void => event.currentTarget.focus();

interface HelpOverlayProps {
  readonly entries: readonly HelpKey[];
  readonly newKeys: ReadonlySet<string>;
  readonly onClose: () => void;
  /** The stage being played, beside the keys. */
  readonly here?: ReactNode;
}
/** One screen that never scrolls: every key the player knows, and the chosen one explained. */
export function HelpOverlay({ entries, newKeys, onClose, here }: HelpOverlayProps) {
  const panel = useRef<HTMLElement>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => {
    const previous = document.activeElement;
    panel.current?.focus();
    return () => {
      // Never hand focus back to a button: the browser would give it Enter and Space, and Enter would reopen help.
      if (!(previous instanceof HTMLElement)) return;
      if (previous.tagName === 'BUTTON') previous.blur();
      else if (previous.isConnected) previous.focus();
    };
  }, []);
  const groups = groupKeys(entries, newKeys);
  const shown = groups.flatMap(group => group.entries);
  const current = shown.find(entry => entry.key === chosen) ?? shown[0];
  const index = current ? shown.indexOf(current) : 0;
  useEffect(() => {
    const handle = (event: KeyboardEvent): void => {
      if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
      const step = STEPS[event.key];
      if (event.key === 'Escape' || event.key === 'q') {
        event.preventDefault(); event.stopImmediatePropagation();
        if (!event.repeat) onClose();
      } else if (step) {
        event.preventDefault(); event.stopImmediatePropagation();
        const buttons = [...panel.current?.querySelectorAll<HTMLElement>(KEY_BUTTONS) ?? []];
        // Focus chooses the key, so a screen reader follows the same move.
        buttons[nextSpot(buttons.map(button => button.getBoundingClientRect()), index, step)]?.focus();
      } else if (event.key === 'Tab') {
        const controls = panel.current?.querySelectorAll<HTMLElement>('button:not([tabindex="-1"])');
        if (!controls?.length) return;
        const first = controls[0]; const last = controls[controls.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener('keydown', handle, true);
    return () => window.removeEventListener('keydown', handle, true);
  }, [index, onClose]);
  return <section ref={panel} tabIndex={-1} className="help-reference" role="dialog" aria-modal="true" aria-label="Help">
    <header className="help-reference__header"><h1>Help</h1><p className="help-reference__note"><kbd>h</kbd><kbd>j</kbd><kbd>k</kbd><kbd>l</kbd> or the mouse: choose a key</p><button onClick={onClose}><kbd>Esc</kbd> Close</button></header>
    <div className="help-reference__spread" data-alone={!here}>
      {here}
      <div className="help-reference__keys" data-few={shown.length <= FEW_KEYS}>
        {current && <Explained entry={current} />}
        <div className="help-reference__groups">
          {groups.map(group => <section key={group.title} aria-label={group.title}><h3>{group.title}</h3><div>
            {group.entries.map(entry => <button key={entry.key} type="button" data-key={entry.key} tabIndex={entry === current ? 0 : -1}
              aria-pressed={entry === current} aria-label={`${keyLabel(entry.key)}: ${entry.description}`}
              onFocus={() => setChosen(entry.key)} onClick={focusKey} onMouseMove={focusKey}>
              <KeyFace name={entry.key} />
            </button>)}
          </div></section>)}
        </div>
      </div>
    </div>
  </section>;
}

/** The chosen key, large: what it does, and the text before and after. */
function Explained({ entry }: { readonly entry: HelpKey }) {
  return <div className="help-reference__chosen">
    <KeyFace name={entry.key} />
    <div><p>{entry.description}</p><Shown entry={entry} /></div>
  </div>;
}

/** Letters run together as they are typed; a named key such as Enter stands apart. */
const typedText = (keys: readonly string[]): string => keys.map(key => key.length > 1 ? ` ${keyLabel(key)} ` : key).join('').trim();

/** The text, the keys pressed, and the text after them. A key that changes nothing you can see has no picture. */
function Shown({ entry }: { readonly entry: HelpKey }) {
  const { initial, before, after, setup, keys } = entry.example;
  if (before === after) return null;
  return <div className="help-reference__example">
    {setup.length > 0 && <><Example label="At first" marked={initial ?? before} /><Press keys={setup} /></>}
    <Example label="Before" marked={before} /><Press keys={keys} /><Example label="After" marked={after} />
  </div>;
}

function Press({ keys }: { readonly keys: readonly string[] }) {
  return <span className="help-reference__press"><kbd>{typedText(keys)}</kbd><span aria-hidden="true">→</span></span>;
}

function Example({ label, marked }: { readonly label: string; readonly marked: string }) {
  const { lines, cursor } = parseMarked(marked);
  return <pre aria-label={label}>{lines.map((line, row) => <span key={row}>{row > 0 && '\n'}{row !== cursor.line ? line
    : <>{line.slice(0, cursor.col)}<mark>{line[cursor.col] ?? ' '}</mark>{line.slice(cursor.col + 1)}</>}</span>)}</pre>;
}
