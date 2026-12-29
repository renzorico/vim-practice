import { CELL, colX, FINE_SCALE, HEIGHT, LAMP, paintArm, paintBeam, paintBlank, paintBody, paintBubble, paintLetter, paintPerson, paintSparks, paintSweptEdge, rowY, stamp, WIDTH, type BattleLayers } from './art.js';
import { paintArena } from './arena.js';
import { STRIKE_MS, WIPE_MS } from './model.js';
import { ease, GIANT, mix, span, type Scene } from './scene.js';

/** The one row that is left. */
const ROW = { x: 62, y: 196 } as const;
const GROUND = 210;
/** Behind the wood it is seen down to here. */
const HORIZON = 133;
const LAST_STAND = { line: 3, col: 6 } as const;
/** Bent over the page, close enough to read it. */
const LEANING = { x: 158, y: 14 } as const;
const SCRIBE = { x: 314, y: GROUND - 30, size: 2 } as const;
/** Everybody in Folio, where they come out when the page is saved. */
const EVERYBODY = ['bram', 'pell', 'wren', 'gull', 'bitt', 'semi', 'cleat', 'mira', 'mason', 'kit', 'pilcrow', 'shut', 'ope', 'tare', 'clerk', 'folio', 'index', 'notary', 'elder', 'lamplighter', 'ash', 'fern', 'ream', 'quire', 'echo'] as const;
const PER_ROW = 10;

function big(context: CanvasRenderingContext2D, name: string, x: number, y: number, size: number, frame: number): void {
  context.save(); context.translate(Math.round(x * FINE_SCALE) / FINE_SCALE, Math.round(y * FINE_SCALE) / FINE_SCALE); context.scale(size, size); paintPerson(context, name, 0, 0, frame); context.restore();
}
/** The answer to the last blow: it takes the whole page, from the right, and everybody with it. */
export function paintWipe(context: CanvasRenderingContext2D, art: BattleLayers, scene: Scene): void {
  const at = scene.at - STRIKE_MS; const { now, reduced } = scene;
  const swept = reduced ? 1 : ease(span(at, 1500, 4200)); const edge = mix(WIDTH + 20, -70, swept);
  const quiet: Scene = { ...scene, at: STRIKE_MS };
  paintArena(context, art, quiet, false);
  const angry = ease(span(at, 200, 900)) * (1 - swept);
  if (angry > 0) { context.globalAlpha = angry * 0.35; context.fillStyle = '#4d0f1c'; context.fillRect(-8, -8, WIDTH + 16, HEIGHT + 16); context.globalAlpha = 1; }
  context.save(); context.beginPath(); context.rect(edge, 0, WIDTH + 80, HEIGHT); context.clip(); paintBlank(context, 0, Math.max(0, edge)); context.restore();
  if (swept > 0 && swept < 1) {
    paintSweptEdge(context, edge);
    for (let index = 0; index < 70 && !reduced; index++) {
      const life = (now / 900 + index * 0.113) % 1; context.globalAlpha = 1 - life; context.fillStyle = ['#e9ebf2', '#7fb069', '#a8353b', '#8fb7e8'][index % 4] ?? '#ffffff';
      context.fillRect(Math.round((edge - life * 34 + index % 7) * 2) / 2, (index * 43) % HEIGHT - life * 12, 2, 2);
    }
    context.globalAlpha = 1;
  }
  const lean = ease(span(at, 4000, 5200)); const shake = angry > 0 && !reduced ? Math.sin(now / 28) * 1.5 * angry : 0;
  context.save(); context.beginPath(); context.rect(-8, -8, WIDTH + 16, 8 + mix(HORIZON, GROUND, ease(span(at, 3000, 4000)))); context.clip();
  paintBody(context, art, { x: mix(Math.max(0, Math.min(GIANT.x, edge + 20)), LEANING.x, lean) + shake, y: mix(GIANT.y, LEANING.y, lean) - angry * 12, eyes: 1 + angry * 0.9, gaze: 0, scars: 6 });
  context.restore();
  if (swept < 1 && !reduced) paintArm(context, art, edge - 6, 150 + Math.sin(at / 160) * 8);
  if (at > 300 && at < 1700) paintBubble(context, GIANT.x + 78, GIANT.y + 96, 'Enough.');
  // Everybody else is under the paper; Tilde is left standing on it.
  const alone = span(at, 4300, 5000);
  paintPerson(context, 'player', mix(colX(LAST_STAND.col) - 1.5, ROW.x - 1.5, alone), mix(rowY(LAST_STAND.line) - 11, ROW.y - 11, alone), 0);
  if (at > WIPE_MS - 500) paintPerson(context, 'dot', 34, ROW.y - 4, 0);
}

/** One row, and somebody very large waiting to see what is put on it. */
export function paintPage(context: CanvasRenderingContext2D, art: BattleLayers, scene: Scene): void {
  const { world, beat, at, now, reduced } = scene; const { lines, cursor, mode } = world.engine;
  const asked = Boolean(world.flags['last.asked']); const hood = beat?.kind === 'hood' ? at : null; const shown = Boolean(world.flags['last.hood']);
  const again = beat?.kind === 'again' && !reduced ? at : null;
  paintBlank(context, 0);
  const row = lines[1] ?? ''; const breath = reduced ? 0 : Math.round(Math.sin(now / 1100) * 2) / 2;
  if (!shown || (hood !== null && hood < 2600)) {
    const sink = hood === null || reduced ? 0 : ease(span(hood, 700, 2500));
    context.save(); context.beginPath(); context.rect(0, 0, WIDTH, GROUND); context.clip();
    paintBody(context, art, { x: LEANING.x + sink * 14, y: LEANING.y + breath + sink * 190, eyes: hood !== null ? 1 - span(hood, 0, 600) : asked ? 0.6 : !reduced && now % 5200 < 140 ? 0.1 : 1, gaze: Math.round((cursor.col - 14) / 3), scars: 6 });
    context.restore();
    // It hangs over the row; a letter makes it stop, and the question makes it draw back.
    const trembling = row.length > 0 && !asked && !reduced ? Math.sin(now / 45) * 0.8 : 0;
    const swipe = again === null ? 0 : Math.sin(span(again, 0, 900) * Math.PI);
    if (hood === null) paintArm(context, art, (asked ? 322 : 300) - swipe * 220 + trembling, (asked ? 132 : 152 - Math.min(18, row.length)) + breath + swipe * 34);
  }
  if (shown) {
    const settle = hood === null || reduced ? 1 : ease(span(hood, 2100, 2600)); const come = hood === null || reduced ? 1 : span(hood, 2600, 3300);
    context.globalAlpha = settle; stamp(context, art.heap, 292, GROUND - 22); context.globalAlpha = 1;
    if (hood !== null) paintSparks(context, 326, GROUND - 40, span(hood, 2000, 3900), ['#ffd766', '#ffe9a8', '#8fd3e8'], 120, 140);
    if (come > 0) { context.globalAlpha = come; big(context, 'author', SCRIBE.x, SCRIBE.y - 2 + (1 - come) * 8 + breath, SCRIBE.size, reduced ? 0 : Math.floor(now / 900)); context.globalAlpha = 1; }
  }
  context.fillStyle = '#b9ad8b'; context.fillRect(ROW.x - 2, ROW.y + CELL.height + 1, 19 * CELL.width, 1);
  [...row].forEach((char, col) => paintLetter(context, char, ROW.x + col * CELL.width, ROW.y, col === cursor.col && cursor.line === 1 && mode !== 'insert' ? 'cursor' : asked ? 'won' : 'plain'));
  if (cursor.line === 1 && cursor.col >= row.length) {
    context.globalAlpha = now % 900 > 500 ? 0.25 : 1; context.fillStyle = '#22242f'; context.fillRect(ROW.x + cursor.col * CELL.width, ROW.y, mode === 'insert' ? 1.5 : CELL.width - 1, CELL.height - 1.5); context.globalAlpha = 1;
  }
  paintPerson(context, 'player', ROW.x + scene.col * CELL.width - 1.5, ROW.y - 11 - scene.hop - (cursor.line === 0 ? 18 : 0), 0);
  paintPerson(context, 'dot', 34, ROW.y - 4 - (row.length > 0 && !reduced ? Math.abs(Math.sin(now / 180)) * 3 : 0), 0);
}

/** Saved: the page fills again from your row outwards, by day, and everybody comes out. */
export function paintHome(context: CanvasRenderingContext2D, art: BattleLayers, scene: Scene): void {
  const { at, now, reduced } = scene;
  const from = { x: ROW.x + 120, y: ROW.y }; const grown = reduced ? 1 : ease(span(at, 500, 3600));
  if (grown < 1) paintPage(context, art, { ...scene, beat: null });
  context.save(); context.beginPath(); context.arc(from.x, from.y, 4 + grown * 420, 0, Math.PI * 2); context.clip();
  stamp(context, art.day, 0, 0); if (at > 2600) paintBeam(context, LAMP.x - 260, LAMP.y + 27, ease(span(at, 2600, 3400)), 0.5);
  stamp(context, art.field, 0, 0);
  EVERYBODY.forEach((name, index) => {
    const start = 2300 + index * 110; const come = reduced ? 1 : ease(span(at, start, start + 260)); if (come === 0) return;
    const line = Math.floor(index / PER_ROW); const x = 10 + (index % PER_ROW) * 37 + line * 9; const y = 146 + line * 24;
    paintPerson(context, name, x, y - (reduced ? 0 : Math.sin(come * Math.PI) * 14 + Math.abs(Math.sin(now / 160 + index * 1.7)) * 3), Math.floor(now / 500) + index);
  });
  paintPerson(context, 'player', 176, 214 - (reduced ? 0 : Math.abs(Math.sin(now / 170)) * 4), 0); paintPerson(context, 'dot', 160, 218, 0);
  paintPerson(context, 'author', 200, 212, reduced ? 0 : Math.floor(now / 900));
  context.restore();
  if (grown > 0 && grown < 1) for (let dot = 0; dot < 260; dot++) {
    const angle = dot / 260 * Math.PI * 2; const radius = 4 + grown * 420 + (dot * 13) % 9; context.fillStyle = dot % 3 ? '#ffd766' : '#fff7dc';
    context.fillRect(Math.round((from.x + Math.cos(angle) * radius) * 2) / 2, Math.round((from.y + Math.sin(angle) * radius) * 2) / 2, 2.5, 2.5);
  }
  if (!reduced && at > 2600) for (let index = 0; index < 90; index++) {
    // Every letter it ever took, coming down.
    const life = ((at - 2600) / 4200 + index * 0.0217) % 1; context.font = "bold 8px 'JetBrains Mono', monospace"; context.globalAlpha = Math.min(1, (1 - life) * 2) * span(at, 2600, 3200);
    context.fillStyle = ['#fff7dc', '#ffd766', '#8fd3e8', '#f7b7a3'][index % 4] ?? '#ffffff'; context.fillText('whathappensnext?'[index % 16] ?? '~', (index * 71) % WIDTH + Math.sin(life * 6 + index) * 6, life * 150 - 6);
  }
  context.globalAlpha = 1;
  if (at > 5200) paintBubble(context, 206, 190, 'So. What happens next?');
  // What Vim says when a file is safe, and what that means here.
  const line = at > 7200 ? 'You are not erased. You are written.' : at > 900 ? '"folio.txt" 4096L written' : '';
  if (line === '') return;
  context.font = "11px 'Jersey 15', sans-serif"; context.fillStyle = '#14151f'; context.fillRect(8, HEIGHT - 21, Math.ceil(context.measureText(line).width) + 14, 15);
  context.fillStyle = '#fff7dc'; context.fillText(line, 15, HEIGHT - 10);
}
