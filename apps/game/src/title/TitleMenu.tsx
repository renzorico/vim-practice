import type { ReactNode } from 'react';
import { KeyFace } from '../ui/KeyFace.js';

export interface TitleChoice { readonly label: string; /** What is behind it, in two or three words. */ readonly note?: string; readonly onChoose: () => void; readonly sound?: boolean }

/** The first choices, one row each. The keys stand on the rows they lead to, as numbers do beside the lines in Vim. */
export function TitleMenu({ choices, selected }: { readonly choices: readonly TitleChoice[]; readonly selected: number }) {
  const gutter = (index: number): ReactNode => index === selected - 1 ? <KeyFace name="k" /> : index === selected + 1 ? <KeyFace name="j" /> : null;
  return <nav aria-label="Start game" className="title-menu">
    <span className="frame-accessible" role="status">{choices[selected]?.label}</span>
    {choices.map(({ label, note, onChoose, sound }, index) => <div key={label} className="title-menu__row">
      <span className="title-menu__gutter" aria-hidden="true">{gutter(index)}</span>
      <button type="button" {...(sound ? { 'data-sound-toggle': true, 'aria-label': `${label}: ${note}`, onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } : {})}
        aria-current={index === selected ? 'true' : undefined} onClick={onChoose}>
        <b>{label}</b>{note && <small>{note}</small>}<span className="title-menu__enter" aria-hidden="true"><KeyFace name="<CR>" /></span>
      </button>
    </div>)}
  </nav>;
}
