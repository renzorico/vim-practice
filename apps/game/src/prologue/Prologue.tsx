import { useCallback, useEffect, useRef } from 'react';
import { track } from '../analytics/track.js';
import { KeyFace } from '../ui/KeyFace.js';
import { FINE_DETAIL } from '../scene/fine/grid.js';
import { usePrologue } from './usePrologue.js';
import { WorldMap } from './WorldMap.js';
import { CAPTIONS } from './data.js';
import { drawPrologue, HEIGHT, WIDTH } from './art.js';
import './prologue.css';

/** The scene that shows the map of Folio over the picture. */
const GOAL_BEAT = 6;

export function Prologue({ onComplete, soundEnabled }: { readonly onComplete: () => void; readonly soundEnabled: boolean }) {
  const seen = useRef(0);
  const finish = useCallback(() => {
    track('intro_ended', { scene: seen.current + 1, scenes: CAPTIONS.length, skipped: seen.current < CAPTIONS.length - 1 });
    onComplete();
  }, [onComplete]);
  const state = usePrologue(finish, soundEnabled);
  seen.current = state.beat;
  return <PrologueScene {...state} onNext={state.next} onSkip={finish} />;
}

export function PrologueScene({ beat, elapsed, shown, reduced, onNext, onSkip }: {
  readonly beat: number; readonly elapsed: number; readonly shown: number; readonly reduced: boolean;
  readonly onNext: () => void; readonly onSkip: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (context) drawPrologue(context, beat, elapsed, reduced);
  }, [beat, elapsed, reduced]);
  const caption = CAPTIONS[beat] ?? CAPTIONS[0];
  const last = beat === CAPTIONS.length - 1;
  return <main className="prologue" aria-label="The story of Folio">
    <canvas className="prologue__picture" ref={canvas} width={WIDTH * FINE_DETAIL} height={HEIGHT * FINE_DETAIL}
      aria-label={`Scene ${beat + 1} of ${CAPTIONS.length}: ${caption.replace('\n', ' ')}`} role="img" />
    <button className="prologue__button prologue__skip" onClick={onSkip} aria-label="Esc skip"><KeyFace name="Esc" /> skip</button>
    {beat === GOAL_BEAT && <div className="prologue__goal"><h1>Your goal</h1><WorldMap world="margin" goal /></div>}
    <div className="prologue__words">
      <p className="prologue__caption" aria-live="polite" aria-atomic="true"><span className="prologue__accessible">{caption}</span><span aria-hidden="true">{caption.slice(0, shown)}</span></p>
      <p className="prologue__note">{last ? "It's real Vim. What you learn here works there." : `${beat + 1} / ${CAPTIONS.length}`}</p>
      <button className="prologue__button" onClick={onNext}><KeyFace name="Enter" /> {last ? 'wake up' : shown < caption.length ? 'show it all' : 'next'}</button>
    </div>
  </main>;
}
