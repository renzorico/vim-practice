import { copy, HEIGHT, prepare, WIDTH } from '../prologue/art.js';
import { FINE_DETAIL } from '../scene/fine/grid.js';
import { FINALE_SCENES, FOLIO_TEXT, QUESTION, type FinaleSceneId } from './data.js';

const CURSOR = '#fabd2f';
const BREATH_MS = 700;

const breath = (elapsed: number, reduced: boolean, offset = 0): number => reduced ? 0 : (Math.floor(elapsed / BREATH_MS) + offset) % 2;
/** To the nearest fine pixel, or the pixel art blurs. */
const snap = (value: number): number => Math.round(value * FINE_DETAIL) / FINE_DETAIL;
/** The file as he sees it: rows of light on the night, and what he types under them. */
function paintFile(context: CanvasRenderingContext2D, elapsed: number, reduced: boolean, asks: boolean): void {
  context.font = "13px 'JetBrains Mono', monospace";
  const rows = asks || reduced ? FOLIO_TEXT.length : Math.min(FOLIO_TEXT.length, Math.ceil(elapsed / (FINALE_SCENES['brother-reads'].ms * 0.9) * FOLIO_TEXT.length));
  const left = 72; const top = 18; const pitch = 15;
  context.fillStyle = '#eef1f4';
  FOLIO_TEXT.slice(0, rows).forEach((row, index) => context.fillText(row, left, top + index * pitch));
  if (!asks) return;
  const typed = reduced ? QUESTION.length : Math.max(0, Math.min(QUESTION.length, Math.floor((elapsed - 700) / 150)));
  const y = top + FOLIO_TEXT.length * pitch;
  context.fillStyle = CURSOR; context.fillText(QUESTION.slice(0, typed), left, y);
  if (breath(elapsed, reduced) === 0) context.fillRect(snap(left + context.measureText(QUESTION.slice(0, typed)).width + 1), y - 10, 7, 12);
}

/** One moment of a finale picture. Everything still was painted once, for the intro. */
export function drawFinale(context: CanvasRenderingContext2D, scene: FinaleSceneId, elapsed: number, reduced: boolean): void {
  const art = prepare(); if (!art) return;
  context.setTransform(FINE_DETAIL, 0, 0, FINE_DETAIL, 0, 0);
  context.imageSmoothingEnabled = false; context.globalAlpha = 1; context.textAlign = 'left';
  copy(context, art.night, 0, 0, WIDTH, HEIGHT);
  switch (scene) {
    case 'brother-reads': paintFile(context, elapsed, reduced, false); break;
    case 'brother-asks': paintFile(context, elapsed, reduced, true); break;
  }
}
