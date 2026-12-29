import { useEffect, useRef } from 'react';
import { FINE_DETAIL } from './fine/grid.js';
import { VIGNETTE } from './fine/vignetteKit.js';
import { vignette } from './fine/vignettes.js';
import { paintPixels } from './terrain/tableau.js';

/** Painted once each, then copied. */
const painted = new Map<string, HTMLCanvasElement>();
function picture(stageId: string): HTMLCanvasElement | null {
  const cached = painted.get(stageId);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = VIGNETTE.width; canvas.height = VIGNETTE.height;
  const context = canvas.getContext('2d'); const art = vignette(stageId);
  if (!context || !art) return null;
  context.scale(FINE_DETAIL, FINE_DETAIL);
  paintPixels(context, art.rects(), 0, 0);
  painted.set(stageId, canvas);
  return canvas;
}

/** The poster of a stage: its people and its trouble. */
export function StageVignette({ stageId, className }: { readonly stageId: string; readonly className: string }): JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const source = picture(stageId);
    if (source) canvas.current?.getContext('2d')?.drawImage(source, 0, 0);
  }, [stageId]);
  return <canvas ref={canvas} className={className} width={VIGNETTE.width} height={VIGNETTE.height} aria-hidden="true" />;
}
