import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { HEIGHT, WIDTH } from '../prologue/art.js';
import { CHARACTERS_PER_SECOND } from '../prologue/data.js';
import { MAX_TICK_MS } from '../prologue/usePrologue.js';
import { FINE_DETAIL } from '../scene/fine/grid.js';
import { KeyFace } from '../ui/KeyFace.js';
import { drawFinale } from './art.js';
import { FINALE_SCENES, type FinaleSceneId } from './data.js';
import '../prologue/prologue.css';

const FRAME_MS = 40;
/** Shows the end of the moving picture at once. False: it had ended, and the key goes on with the story. */
export type FinishPicture = () => boolean;

/** A picture of the last stage, told as the intro was: the same page, the same words under it. */
export function FinaleScene({ scene, finish, onAdvance }: {
  readonly scene: FinaleSceneId; readonly finish?: MutableRefObject<FinishPicture | null> | undefined; readonly onAdvance: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [reduced] = useState(() => typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false));
  const [elapsed, setElapsed] = useState(0);
  const { caption, ms } = FINALE_SCENES[scene];
  const length = Math.max(ms, caption.length / CHARACTERS_PER_SECOND * 1000);
  const moving = !reduced && elapsed < length;
  useEffect(() => {
    if (reduced) return;
    // People go on breathing after the picture has ended.
    let previous = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const delta = Math.max(0, Math.min(MAX_TICK_MS, now - previous));
      previous = now;
      if (!document.hidden) setElapsed(value => value + delta);
    }, FRAME_MS);
    return () => window.clearInterval(timer);
  }, [reduced]);
  useEffect(() => {
    if (!finish) return;
    finish.current = () => { if (moving) setElapsed(length); return moving; };
    return () => { finish.current = null; };
  }, [finish, moving, length]);
  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (context) drawFinale(context, scene, elapsed, reduced);
  }, [scene, elapsed, reduced]);
  const shown = reduced ? caption.length : Math.floor(elapsed / 1000 * CHARACTERS_PER_SECOND);
  return <section className="prologue prologue--told" role="dialog" aria-label="Story">
    <canvas className="prologue__picture" ref={canvas} width={WIDTH * FINE_DETAIL} height={HEIGHT * FINE_DETAIL} aria-hidden="true" />
    <div className="prologue__words">
      <p className="prologue__caption" aria-live="polite" aria-atomic="true"><span className="prologue__accessible">{caption}</span><span aria-hidden="true">{caption.slice(0, shown)}</span></p>
      <button className="prologue__button" aria-label="Enter to go on" onClick={onAdvance}><KeyFace name="Enter" /> {moving ? 'show it all' : 'next'}</button>
    </div>
  </section>;
}
