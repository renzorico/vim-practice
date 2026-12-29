import { useEffect, useRef } from 'react';
import { FINE_DETAIL } from '../scene/fine/grid.js';
import { LOOP_MS, paintDrama, prepareDrama, STILL_MS } from './drama.js';
import { paintBare, paintFrame, paintText, paintWorld, TITLE_FRAME_MS, TITLE_HEIGHT, TITLE_WIDTH } from './scene.js';

/** The canvas has more pixels than the art, so the keys in it stay sharp. */
const SHARP = 2;
/** Smooth enough for somebody running, and an old laptop keeps up. */
const DRAMA_FRAME_MS = 50;
type Draw = (elapsed: number, still: boolean) => void;

function layer(paint: (context: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  canvas.width = TITLE_WIDTH * FINE_DETAIL; canvas.height = TITLE_HEIGHT * FINE_DETAIL;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.scale(FINE_DETAIL, FINE_DETAIL);
  paint(context);
  return canvas;
}
/** The village at peace, the lamp lit. */
function calm(context: CanvasRenderingContext2D): Draw | null {
  const world = layer(target => paintWorld(target, true)); const bare = layer(target => paintBare(target, true)); const letters = layer(paintText);
  return world && bare && letters ? (elapsed, still) => paintFrame(context, { world, bare, letters }, elapsed, still, true) : null;
}
/** The village under attack, over and over. */
function attack(context: CanvasRenderingContext2D): Draw | null {
  const layers = prepareDrama();
  return layers ? (elapsed, still) => paintDrama(context, layers, still ? STILL_MS : elapsed % LOOP_MS, still) : null;
}

/** What the game is about, behind its first menu. Once the file is saved, nobody attacks any more. */
export function TitleScene({ saved = false }: { readonly saved?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    const draw = context ? (saved ? calm : attack)(context) : null;
    if (!context || !draw) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const start = Date.now();
    const frame = (): void => {
      context.setTransform(FINE_DETAIL * SHARP, 0, 0, FINE_DETAIL * SHARP, 0, 0);
      context.imageSmoothingEnabled = false;
      draw(Date.now() - start, reduced.matches);
    };
    let timer: ReturnType<typeof setInterval> | undefined;
    // Nothing moves with reduced motion or in a hidden tab, so nothing wakes up either.
    const restart = (): void => {
      clearInterval(timer);
      frame();
      if (!reduced.matches && !document.hidden) timer = setInterval(frame, saved ? TITLE_FRAME_MS : DRAMA_FRAME_MS);
    };
    restart();
    reduced.addEventListener('change', restart);
    document.addEventListener('visibilitychange', restart);
    return () => {
      clearInterval(timer);
      reduced.removeEventListener('change', restart);
      document.removeEventListener('visibilitychange', restart);
    };
  }, [saved]);
  return <canvas className="title-scene" ref={canvas} width={TITLE_WIDTH * FINE_DETAIL * SHARP} height={TITLE_HEIGHT * FINE_DETAIL * SHARP} aria-hidden="true" />;
}
