import { KeyFace } from '../../ui/KeyFace.js';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { keyLabel } from '../keyLabel.js';
import { parseMarked } from '../notebook/pageModel.js';
import { groupKeys } from './groups.js';
import type { HelpKey } from './keys.js';

const SCROLL_STEP = 120;

interface HelpOverlayProps {
  readonly entries: readonly HelpKey[];
  readonly newKeys: ReadonlySet<string>;
  readonly onClose: () => void;
  /** The stage being played, beside the list of keys. */
  readonly here?: ReactNode;
}
export function HelpOverlay({ entries, newKeys, onClose, here }: HelpOverlayProps) {
  const panel = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [filtering, setFiltering] = useState(false);
  const [query, setQuery] = useState('');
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
  useEffect(() => { if (filtering) input.current?.focus(); }, [filtering]);
  useEffect(() => {
    const handle = (event: KeyboardEvent): void => {
      if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.repeat && (event.key === 'Escape' || event.key === 'q')) { event.preventDefault(); event.stopImmediatePropagation(); return; }
      if (event.key === 'Escape') {
        event.preventDefault(); event.stopImmediatePropagation();
        if (filtering || query) { setQuery(''); setFiltering(false); panel.current?.focus(); }
        else onClose();
      } else if (!filtering && ['q', '/', 'j', 'k'].includes(event.key)) {
        event.preventDefault(); event.stopImmediatePropagation();
        if (event.key === 'q') onClose();
        else if (event.key === '/') setFiltering(true);
        else panel.current?.scrollBy({ top: event.key === 'j' ? SCROLL_STEP : -SCROLL_STEP });
      } else if (event.key === 'Tab') {
        const controls = panel.current?.querySelectorAll<HTMLElement>('button, input');
        if (!controls?.length) return;
        const first = controls[0]; const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener('keydown', handle, true);
    return () => window.removeEventListener('keydown', handle, true);
  }, [filtering, query, onClose]);
  const wanted = query.trim().toLowerCase();
  const groups = groupKeys(entries, newKeys).map(group => ({ ...group,
    entries: group.entries.filter(entry => `${entry.key} ${keyLabel(entry.key)} ${entry.description}`.toLowerCase().includes(wanted)),
  })).filter(group => group.entries.length > 0);
  return <section ref={panel} tabIndex={-1} className="help-reference" role="dialog" aria-modal="true" aria-label="Help">
    <header className="help-reference__header"><h1>Help</h1><button onClick={onClose}><kbd>Esc</kbd> Close</button></header>
    <div className="help-reference__spread" data-alone={!here}>
      {here}
      <div className="help-reference__keys">
        <div className="help-reference__bar">
          <h2>Your keys</h2>
          <label><kbd>/</kbd><input ref={input} type="search" aria-label="Search your keys" value={query} placeholder="Search: delete, word, w…"
            onFocus={() => setFiltering(true)} onBlur={() => setFiltering(false)} onChange={event => setQuery(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter') { setFiltering(false); panel.current?.focus(); } }} /></label>
        </div>
        <p className="help-reference__note"><span>In the examples, the <mark>gold</mark> letter is where you stand.</span><span><kbd>j</kbd> <kbd>k</kbd> scroll</span></p>
        {groups.map(group => <section key={group.title} aria-label={group.title}><h3>{group.title}</h3><dl>
          {group.entries.map(entry => <div className="help-reference__entry" key={entry.key}>
            <dt><KeyFace name={entry.key} /></dt>
            <dd><p>{entry.description}</p></dd><Shown entry={entry} />
          </div>)}
        </dl></section>)}
        {groups.length === 0 && <p role="status">None of your keys match. <kbd>Esc</kbd> shows them all again.</p>}
      </div>
    </div>
  </section>;
}

/** Letters run together as they are typed; a named key such as Enter stands apart. */
const typedText = (keys: readonly string[]): string => keys.map(key => key.length > 1 ? ` ${keyLabel(key)} ` : key).join('').trim();

/** The text, the keys pressed, and the text after them. A key that changes nothing you can see has no picture. */
function Shown({ entry }: { readonly entry: HelpKey }) {
  const { initial, before, after, setup, keys } = entry.example;
  if (before === after) return null;
  // The key already stands at the start of the row: the arrow names keys only when there is more to press.
  const alone = setup.length === 0 && keys.join('') === entry.key;
  return <dd className="help-reference__example" data-long={setup.length > 0}>
    {setup.length > 0 && <><Example label="At first" marked={initial ?? before} /><Press keys={setup} /></>}
    <Example label="Before" marked={before} /><Press keys={alone ? [] : keys} /><Example label="After" marked={after} />
  </dd>;
}

function Press({ keys }: { readonly keys: readonly string[] }) {
  return <span className="help-reference__press">{keys.length > 0 && <kbd>{typedText(keys)}</kbd>}<span aria-hidden="true">→</span></span>;
}

function Example({ label, marked }: { readonly label: string; readonly marked: string }) {
  const { lines, cursor } = parseMarked(marked);
  return <pre aria-label={label}>{lines.map((line, row) => <span key={row}>{row > 0 && '\n'}{row !== cursor.line ? line
    : <>{line.slice(0, cursor.col)}<mark>{line[cursor.col] ?? ' '}</mark>{line.slice(cursor.col + 1)}</>}</span>)}</pre>;
}
