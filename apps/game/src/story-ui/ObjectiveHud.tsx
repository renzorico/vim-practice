import { KeyFace } from '../ui/KeyFace.js';
import type { ReactNode } from 'react';
import { keyLabel } from '../play2/keyLabel.js';
import { keyParts, KeyText } from '../play2/KeyText.js';
import type { Guide } from '../play2/guides.js';
import { heartsText } from './hud';

interface ObjectiveHudProps {
  readonly title?: string;
  readonly gauges?: ReactNode;
  /** From `StoryEngine.objectives`, main quests first. */
  readonly objectives: readonly string[];
  readonly hearts: number;
  /** 0 where nothing can hurt the player: no hearts are drawn. */
  readonly maxHearts: number;
  /** Said under the hearts right after losing one. */
  readonly heartNote?: readonly string[] | null;
  readonly guide?: Guide | null;
  readonly positioned?: boolean;
  /** The player has used these keys before: ask for them instead of naming them. */
  readonly fromMemory?: boolean;
  /** With `fromMemory`: the place is the player's to find as well. */
  readonly ownMove?: boolean;
  /** What the whole journey is for, and how far off it is. */
  readonly trail?: string;
}

/** Objective text without its keycap markup, for titles and screen readers. */
function plainText(objective: string): string {
  return keyParts(objective).map(part => part.text).join('');
}

/** Three things over the field: hearts, the pinned note with what to do now, and the stage's own gauge if it has one. */
export function ObjectiveHud({ objectives, hearts, maxHearts, guide, positioned, fromMemory, ownMove, trail, title, gauges, heartNote }: ObjectiveHudProps) {
  // With no tile to stand on, a guide would only repeat the keycaps already in the objective.
  const named = !guide?.standAt && keyParts(objectives[0] ?? '').some(part => part.keycap);
  return (
    <aside className="objective-hud" aria-label="Objectives">
      <div className="objective-hud__place">
        {title && <h1 className="frame-accessible">{title}</h1>}
        {maxHearts > 0 && <span className="objective-hud__hearts" aria-label={`${hearts} of ${maxHearts} hearts`}>
          {heartsText(hearts, maxHearts)}
        </span>}
        {trail && <p className="objective-hud__trail">{trail}</p>}
        <div role="status">{heartNote && <div className="heart-note">{heartNote.map(line => <p key={line}>{line}</p>)}</div>}</div>
      </div>
      <div className="objective-hud__strip" data-empty={objectives.length === 0}>
        <div className="objective-hud__main" key={objectives[0] ?? ''}>
          {objectives.length > 0 && <KeyText text={objectives[0] ?? ''} />}
        </div>
        <div className="objective-hud__side">
          {objectives.length > 1 && <><span aria-hidden="true" title={objectives.slice(1).map(plainText).join('\n')}>+{objectives.length - 1}</span>
            <ul className="frame-accessible">{objectives.slice(1).map(objective => <li key={objective}>{plainText(objective)}</li>)}</ul></>}
        </div>
        <div className="objective-hud__guide">
      {guide && !named && fromMemory && ownMove && <div className="objective-guide">Your move, or <KeyFace name=":hint" /></div>}
      {guide && !named && !(fromMemory && ownMove) && <div className={`objective-guide${positioned ? ' objective-guide--ready' : ''}`}>
        {positioned || !guide.standAt ? 'Press' : <>Stand on <svg aria-label="the marker" width="16" height="16" viewBox="0 0 16 16"><rect x="2" y="2" width="12" height="12" fill="none" stroke="currentColor" strokeDasharray="2 2" /></svg> then</>}
        {fromMemory ? <>the key you know, or <KeyFace name=":hint" /></> : guide.keys.map((key, index) => <KeyFace key={index} name={key} />)}
      </div>}
        </div>
      </div>
      <div className="objective-hud__stats">{gauges}</div>
    </aside>
  );
}
