import { KeyText, keyParts, keyTextLength } from '../play2/KeyText.js';
import { useDialogueSound } from '../audio/hooks.js';
import { useEffect, useState } from 'react';
import { Portrait } from '../scene/sprites/Portrait.js';
import { portraitId } from '../scene/sprites/portraits/speakers.js';
import type { Line } from '@escape/story';
import { isWaitingPress, speakerName } from './advance';
import { moodFor } from './mood.js';
import { useSequence } from './useSequence';

interface DialogueBoxProps {
  /** The lines to show. null or empty means closed: nothing renders and no key is captured. */
  readonly lines: readonly Line[] | null;
  /** When supplied, the session owns progression and keyboard capture. */
  readonly activeIndex?: number;
  readonly dialogueId?: string;
  /** Called once per sequence, or once per advance in session-owned mode. */
  readonly onFinish: () => void;
}

const CHARACTERS_PER_SECOND = 60;
const REVEAL_INTERVAL_MS = 1000 / CHARACTERS_PER_SECOND;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Cosmetic timer only: it never captures a key or calls the session. */
function RevealedText({ text, speaker }: { readonly text: string; readonly speaker: string }) {
  const [shown, setShown] = useState(0);
  const [reduced, setReduced] = useState(() =>
    typeof window === 'undefined' || !window.matchMedia || window.matchMedia(REDUCED_MOTION_QUERY).matches);
  useEffect(() => {
    const preference = window.matchMedia?.(REDUCED_MOTION_QUERY);
    if (!preference) return;
    const changed = () => setReduced(preference.matches);
    changed();
    preference.addEventListener('change', changed);
    return () => preference.removeEventListener('change', changed);
  }, []);
  useEffect(() => {
    if (reduced) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      const count = Math.floor((Date.now() - started) * CHARACTERS_PER_SECOND / 1000);
      setShown(Math.min(keyTextLength(text), count));
      if (count >= keyTextLength(text)) window.clearInterval(timer);
    }, REVEAL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [text, reduced]);
  const visible = reduced ? keyTextLength(text) : shown;
  useDialogueSound(speaker, visible, reduced);
  return <>
    <span className="dialogue__accessible" aria-live="polite" aria-atomic="true">{keyParts(text).map(part => part.text).join('')}</span>
    <span aria-hidden="true">{keyParts(text).some(part => part.keycap) ? <KeyText text={text} visible={visible} /> : <>{text.slice(0, visible)}<span className="dialogue__unrevealed">{text.slice(visible)}</span></>}</span>
  </>;
}

export function DialogueBox(props: DialogueBoxProps) {
  if (props.activeIndex !== undefined) {
    const line = props.lines?.[props.activeIndex];
    return <DialogueLine key={`${props.dialogueId ?? ''}:${props.activeIndex}:${line?.text ?? ''}`}
      line={line} mood={moodForLine(line, props.dialogueId, props.activeIndex)} onAdvance={props.onFinish} />;
  }
  return <SequenceDialogueBox {...props} />;
}

function moodForLine(line: Line | undefined, dialogueId: string | undefined, index: number) {
  return line === undefined ? 'neutral' : moodFor(line, dialogueId, index);
}

function SequenceDialogueBox({ lines, onFinish, dialogueId }: DialogueBoxProps) {
  const { item, advance } = useSequence(lines, onFinish);
  const line = item === null ? undefined : lines?.[item];
  return <DialogueLine key={`${dialogueId ?? ''}:${item}:${line?.text ?? ''}`} line={line}
    mood={moodForLine(line, dialogueId, item ?? 0)} onAdvance={advance} />;
}

/** Counts the game keys pressed while a line is open: they do nothing yet, so the box points at Enter. */
function useNudges(open: boolean): number {
  const [nudges, setNudges] = useState(0);
  useEffect(() => {
    if (!open) return undefined;
    const pressed = (event: KeyboardEvent): void => { if (isWaitingPress(event)) setNudges(count => count + 1); };
    window.addEventListener('keydown', pressed);
    return () => window.removeEventListener('keydown', pressed);
  }, [open]);
  return nudges;
}

function DialogueLine({ line, mood, onAdvance }: {
  readonly line: Line | undefined;
  readonly mood: ReturnType<typeof moodFor>;
  readonly onAdvance?: () => void;
}) {
  const nudges = useNudges(line !== undefined);
  if (line === undefined) return null;
  const name = speakerName(line);
  const speaker = line.speaker === 'npc' ? line.name ?? '' : line.speaker;
  const instruction = keyParts(line.text).some(part => part.keycap);
  return (
    <div className={`dialogue dialogue--${line.speaker}${instruction ? ' dialogue--instruction' : ''}`} data-narration={!name} role="dialog" aria-label={name || 'Message'}>
      {name && <Portrait sprite={speaker} mood={mood} />}
      {(name !== '' || instruction) && <div className="dialogue__tabs">
        {name !== '' && <div className="dialogue__name" data-speaker={portraitId(speaker)}>{name}</div>}
        {instruction && <div className="dialogue__try">Try this</div>}
      </div>}
      <p className="dialogue__text"><RevealedText text={line.text} speaker={speaker} /></p>
      <button type="button" className="dialogue__hint" aria-label="Enter to go on" onClick={onAdvance}>
        {nudges > 0 && <span className="dialogue__first">First press</span>}
        {' '}<kbd key={nudges} className={nudges > 0 ? 'dialogue__nudge' : undefined}>Enter</kbd>
      </button>
    </div>
  );
}
