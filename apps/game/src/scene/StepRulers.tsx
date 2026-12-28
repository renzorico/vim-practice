import { useLayoutEffect, useRef } from 'react';
import type { Position } from '@escape/engine';
import { bufferSize } from './camera.js';
import type { LabelCamera } from './FieldLabels.js';
import { contrastRatio, TILE_SIZE, WORLD_PALETTES } from './palette.js';
import type { Stage } from '@escape/world';
import { isFineStage } from './fine/lowlands.js';

/** Space between the map and its numbers, and the least between the numbers and the edge of the view. */
const GAP = 6;
/** Every fifth number is brighter, to count by. */
const STRONG_EVERY = 5;
/** Ground this far from ink is pale: the numbers are written in ink there, and in paper elsewhere. */
const PALE_CONTRAST = 7;
export function isPaleGround({ id, world }: Pick<Stage, 'id' | 'world'>): boolean {
  // Fine stages stand in a dark wood, whatever the ground of their world.
  return !isFineStage(id) && contrastRatio(WORLD_PALETTES[world].ground, WORLD_PALETTES[world].ink) >= PALE_CONTRAST;
}

/**
 * How many steps away each row and column is, outside the map: Vim's `relativenumber`, on both axes.
 * The number is the count to type: `5j` for the row that says 5.
 */
export function StepRulers({ pale, lines, cursor, zoom, view, camera }: {
  readonly pale: boolean; readonly lines: readonly string[]; readonly cursor: Position; readonly zoom: number;
  readonly view: { readonly width: number; readonly height: number }; readonly camera: LabelCamera;
}): JSX.Element | null {
  const rows = useRef<HTMLDivElement>(null);
  const cols = useRef<HTMLDivElement>(null);
  const tile = zoom * TILE_SIZE;
  const { width, height } = bufferSize(lines);
  useLayoutEffect(() => {
    camera.rulers = () => {
      const left = Math.round(view.width / 2 - camera.x * zoom); const top = Math.round(view.height / 2 - camera.y * zoom);
      if (rows.current) {
        // Beside the map, or at the edge of the view when the map reaches past it.
        const x = Math.max(GAP, left - rows.current.offsetWidth - GAP);
        rows.current.style.transform = `translate(${x}px, ${top}px)`;
      }
      if (cols.current) {
        const y = Math.min(view.height - cols.current.offsetHeight - GAP, top + height * tile + GAP);
        cols.current.style.transform = `translate(${left}px, ${y}px)`;
      }
    };
    camera.rulers();
    return () => { camera.rulers = null; };
  });
  if (view.width === 0) return null;
  const mark = (index: number, at: number, size: 'width' | 'height') => {
    const steps = Math.abs(index - at);
    return <span key={index} data-here={steps === 0} data-strong={steps % STRONG_EVERY === 0} style={{ [size]: tile }}>{steps === 0 ? '' : steps}</span>;
  };
  return <div className="step-rulers" data-pale={pale} aria-hidden="true">
    <div ref={rows} className="step-rulers__rows">{Array.from({ length: height }, (_, line) => mark(line, cursor.line, 'height'))}</div>
    <div ref={cols} className="step-rulers__cols">{Array.from({ length: width }, (_, col) => mark(col, cursor.col, 'width'))}</div>
  </div>;
}
