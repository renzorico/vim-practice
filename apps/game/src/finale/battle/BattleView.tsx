import { useEffect, useRef, type MutableRefObject } from 'react';
import type { WorldEvent, WorldState } from '@escape/world';
import { synth } from '../../audio/synth.js';
import { CELL, colX, HEIGHT, LAMP, paintArm, paintBackdrop, paintBeam, paintBody, paintBubble, paintCountdown, paintField, paintLetter, paintPerson, prepareBattle, ROWS_AT, rowY, SHARP, WIDTH, type BattleLayers, type TileLook } from './art.js';
import { BEAT_MS, beatFor, mended, roundOf, TAKEN_CALL, turnsLeft, type Beat } from './model.js';

const FRAME_MS = 33;
const WALK_MS = 110;
/** Where the giant stands, and where its face is. */
const GIANT = { x: 186, y: 4 } as const;
/** The light runs on past the face, off the picture. */
const BEAM_LENGTH = 1.9;
const FACE = { x: GIANT.x + 137, y: GIANT.y + 60 } as const;
/** Everyone who came back, beside the rows. */
const FRIENDS: readonly (readonly [string, number, number])[] = [
  ['elder', 14, 150], ['lamplighter', 74, 147], ['fern', 42, 158], ['ash', 72, 172], ['quire', 12, 186], ['ream', 44, 192], ['echo', 74, 204],
];
const ease = (value: number): number => { const held = Math.max(0, Math.min(1, value)); return held * held * (3 - 2 * held); };
const span = (at: number, from: number, to: number): number => Math.max(0, Math.min(1, (at - from) / (to - from)));

interface Scene {
  readonly world: WorldState; readonly lines: readonly string[]; readonly step: string | undefined; readonly talking: boolean;
  readonly beat: Beat | null; /** Milliseconds into the beat. */ readonly at: number;
  readonly now: number; readonly reduced: boolean; readonly player: { readonly x: number; readonly y: number; readonly hop: number };
}
/** One frame of the battle. */
function paint(context: CanvasRenderingContext2D, art: BattleLayers, scene: Scene): void {
  const { world, beat, at, now, reduced, step, talking } = scene;
  const strike = beat?.kind === 'strike' ? at : null; const grab = beat?.kind === 'grab' ? at : null; const enter = beat?.kind === 'enter' ? at : null;
  const round = roundOf(step) ?? (beat?.kind === 'strike' ? beat.round : undefined);
  const lampLit = Boolean(world.flags['last.lamp']) && (strike === null || strike > 700);
  const hurt = strike === null ? 0 : ease(span(strike, 1000, 1200)) * (1 - ease(span(strike, 2300, 3000)));
  const shaking = reduced ? 0 : strike !== null && strike > 1000 && strike < 1700 ? 3 * (1 - span(strike, 1000, 1700)) : grab !== null && grab > 180 && grab < 520 ? 2.5 * (1 - span(grab, 180, 520))
    : enter !== null && enter < 2000 ? 1 : 0;
  context.setTransform(SHARP, 0, 0, SHARP, 0, 0); context.imageSmoothingEnabled = false; context.globalAlpha = 1;
  context.fillStyle = '#0d1030'; context.fillRect(0, 0, WIDTH, HEIGHT);
  context.save();
  context.translate(Math.round(Math.sin(now / 17) * shaking * 2) / 2, Math.round(Math.cos(now / 13) * shaking * 2) / 2);
  paintBackdrop(context, art, lampLit);
  // It rises from behind the wood, and sways as it breathes.
  const sway = reduced ? 0 : Math.round(Math.sin(now / 900) * 2) / 2 * 2;
  const rise = enter === null || reduced ? 0 : (1 - ease(span(enter, 0, 2200))) * 170;
  const blink = !reduced && now % 4700 < 130;
  paintBody(context, art, { x: GIANT.x + hurt * 16, y: GIANT.y + sway + rise - hurt * 6, eyes: hurt > 0.3 ? 0.15 : blink ? 0.1 : 1, gaze: reduced ? 0 : Math.round((scene.player.x - 200) / 60), burnt: Boolean(world.flags['last.lamp']) && (strike === null || strike > 1200) });
  if (strike !== null && strike > 700) paintBeam(context, LAMP.x + (FACE.x - LAMP.x) * BEAM_LENGTH, LAMP.y + (FACE.y - LAMP.y) * BEAM_LENGTH, reduced ? 1 : ease(span(strike, 700, 1000)), 1 - ease(span(strike, 2200, 2700)));
  paintField(context, art);

  const left = turnsLeft(world);
  const target = round ? scene.lines.findIndex(line => round.wants.test(line)) : -1;
  const hunted = target >= 0 && left !== null && strike === null;
  scene.lines.forEach((text, line) => {
    if (line === 0) return;
    const winning = strike !== null && beat?.kind === 'strike' && line === beat.round.row;
    const won = winning || mended(world, text);
    [...text].forEach((char, col) => {
      const under = strike === null && grab === null && line === world.engine.cursor.line && col === world.engine.cursor.col;
      const pulse = hunted && line === target && !reduced && left <= 2 ? Math.sin(now / 90 + col) * 0.8 : 0;
      const lift = winning && !reduced ? -Math.max(0, Math.sin(span(strike, col * 25, col * 25 + 260) * Math.PI)) * 6 : pulse;
      const look: TileLook = under ? 'cursor' : won ? 'won' : line === target && hunted ? 'danger' : 'plain';
      paintLetter(context, char, colX(col), rowY(line) + lift, look);
    });
    const { cursor, mode } = world.engine;
    if (line === cursor.line && cursor.col >= text.length && strike === null) {
      context.globalAlpha = mode === 'insert' && now % 900 > 500 ? 0.3 : 1; context.fillStyle = '#f7f3df'; context.fillRect(colX(cursor.col), rowY(line), mode === 'insert' ? 1.5 : CELL.width - 1, CELL.height - 1.5); context.globalAlpha = 1;
    }
  });
  if (hunted && !talking) paintCountdown(context, colX(Math.max(scene.lines[target]?.length ?? 0, world.engine.cursor.line === target ? world.engine.cursor.col + 2 : 0)) + 6, rowY(target), left, left <= 2 && (reduced || now % 500 < 300));

  FRIENDS.forEach(([name, x, y], index) => {
    const striking = beat?.kind === 'strike' && beat.round.who === name;
    const appear = enter === null || reduced ? 1 : span(enter, 1500 + index * 110, 1700 + index * 110);
    if (appear === 0) return;
    const jump = striking && !reduced ? ease(span(at, 250, 650)) : 0; const back = striking ? ease(span(at, 2500, 2900)) : 0;
    const cheer = strike !== null && strike > 1300 && !striking && !reduced ? Math.abs(Math.sin(now / 110 + index)) * 4 : 0;
    const afraid = hunted && left <= 2 && !reduced ? Math.sin(now / 40 + index * 2) * 0.6 : 0;
    const forward = jump * (1 - back);
    paintPerson(context, name, x + forward * 100 + afraid, y - (1 - appear) * 10 - cheer - forward * 12 - Math.sin(Math.min(1, jump) * Math.PI) * 16, reduced ? 0 : Math.floor(now / 700) + index);
  });
  const speaker = FRIENDS.find(([name]) => name === round?.who);
  if (speaker && !talking && enter === null) {
    if (strike !== null && beat?.kind === 'strike') { if (strike > 600 && strike < 2500) paintBubble(context, speaker[1] + 104, speaker[2] - 34, beat.round.strike); }
    else if (target < 0) paintBubble(context, speaker[1], speaker[2] - 24, TAKEN_CALL);
    else if (left !== null && world.engine.mode !== 'insert') paintBubble(context, speaker[1], speaker[2] - 24, left <= 2 ? round?.hurry ?? '' : round?.calls ?? '');
  }
  const { x, y, hop } = scene.player;
  paintPerson(context, 'player', x - 1.5, y - 11 - hop, 0);

  // The hand: over its row, lower with every turn; down on it; flung away by a blow.
  const over = hunted && target >= 0 ? colX((scene.lines[target]?.length ?? 0) - 4) : 262;
  const high = hunted && target >= 0 ? rowY(target) - 14 - Math.min(7, left ?? 7) * 5 : 112;
  if (enter === null || reduced) {
    if (grab !== null && beat?.kind === 'grab') {
      const down = ease(span(grab, 0, 180)); const up = ease(span(grab, 420, 1100));
      const palm = { x: colX(beat.text.length - 4), y: rowY(beat.line) - 20 + down * 22 - up * 110 };
      if (grab < 1100) [...beat.text].forEach((char, col) => paintLetter(context, char, colX(col) + up * (col - 8) * 2, rowY(beat.line) - up * (110 + col % 3 * 14), 'danger'));
      paintArm(context, art, palm.x + up * 40, palm.y);
    } else { // Hit, it throws the hand over its eyes.
      paintArm(context, art, over + (FACE.x + 6 - over) * hurt, high + sway + (FACE.y - 2 - high) * hurt);
    }
  }
  if (strike !== null && strike > 1000 && strike < 2200 && !reduced) for (let index = 0; index < 90; index++) {
    const angle = index * 2.4; const reach = span(strike, 1000, 2000) * (30 + (index * 37) % 60);
    context.globalAlpha = 1 - span(strike, 1300, 2200); context.fillStyle = ['#fff3c8', '#ffd766', '#ffffff', '#f4a259'][index % 4] ?? '#ffffff';
    context.fillRect(Math.round((FACE.x + Math.cos(angle) * reach) * 2) / 2, Math.round((FACE.y + Math.sin(angle) * reach * 0.8) * 2) / 2, 1 + index % 3 * 0.5, 1 + index % 3 * 0.5);
  }
  context.restore();
  const flash = reduced ? 0 : strike !== null ? 0.7 * span(strike, 940, 1000) * (1 - span(strike, 1000, 1240)) : 0;
  if (flash > 0) { context.globalAlpha = flash; context.fillStyle = '#fff3c8'; context.fillRect(0, 0, WIDTH, HEIGHT); }
  const pain = grab !== null ? 0.4 * (1 - span(grab, 180, 700)) * span(grab, 120, 180) : 0;
  if (pain > 0) { context.globalAlpha = pain; context.fillStyle = '#c22f3a'; context.fillRect(0, 0, WIDTH, HEIGHT); }
  context.globalAlpha = 1;
}

/** The last battle. The stage under it is an ordinary field stage: this only shows it. `busy` is true while a blow plays, and keys wait. */
export function BattleView({ world, events, step, talking, busy, covered = false, label }: {
  readonly world: WorldState; readonly events: readonly WorldEvent[]; readonly step: string | undefined; readonly talking: boolean;
  readonly busy?: MutableRefObject<boolean> | undefined; /** Nothing starts until it can be seen. */ readonly covered?: boolean; readonly label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ world, step, talking }); latest.current = { world, step, talking };
  const show = useRef<{ beat: Beat | null; since: number; lines: readonly string[]; x: number; y: number }>({ beat: { kind: 'enter' }, since: performance.now(), lines: world.engine.lines, x: colX(world.engine.cursor.col), y: rowY(world.engine.cursor.line) });
  const before = useRef(world.engine.lines);
  const hidden = useRef(covered); hidden.current = covered;
  useEffect(() => {
    if (!covered && show.current.beat?.kind === 'enter') return synth.play([0, 450, 900, 1350].map(offsetMs => ({ kind: 'delete', offsetMs, row: true })));
  }, [covered]);
  useEffect(() => {
    const beat = beatFor(events, before.current);
    before.current = world.engine.lines;
    if (!beat) return;
    Object.assign(show.current, { beat, since: performance.now() });
    if (beat.kind === 'grab') return synth.play([{ kind: 'hit', offsetMs: 180 }, { kind: 'delete', offsetMs: 420, row: true }]);
    return synth.play([{ kind: 'lever', offsetMs: 250 }, { kind: 'trigger', offsetMs: 700 }, { kind: 'hit', offsetMs: 1000 }, { kind: 'clear', offsetMs: 1500 }]);
    // Only a finished command brings new events.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events]);
  useEffect(() => {
    const context = canvas.current?.getContext('2d'); const art = prepareBattle();
    if (!context || !art) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let last = performance.now();
    const draw = (): void => {
      const now = performance.now(); const passed = Math.min(100, now - last); last = now;
      const state = show.current; const current = latest.current; const { cursor, lines } = current.world.engine;
      if (hidden.current) state.since = now;
      const at = now - state.since;
      if (state.beat && at >= (reduced && state.beat.kind === 'enter' ? 0 : BEAT_MS[state.beat.kind])) state.beat = null;
      if (busy) busy.current = state.beat !== null;
      if (canvas.current) canvas.current.dataset.entering = String(state.beat?.kind === 'enter');
      const toX = colX(cursor.col); const toY = rowY(Math.max(1, cursor.line));
      const step = reduced ? 1 : Math.min(1, passed / WALK_MS * 1.6);
      state.x += (toX - state.x) * step; state.y += (toY - state.y) * step;
      const far = Math.hypot(toX - state.x, toY - state.y);
      paint(context, art, { ...current, lines, beat: state.beat, at, now, reduced, player: { x: state.x, y: state.y, hop: Math.min(8, far / 3) } });
    };
    draw();
    const timer = window.setInterval(draw, FRAME_MS);
    return () => { window.clearInterval(timer); if (busy) busy.current = false; };
  }, [busy]);
  return <canvas ref={canvas} className="battle-view" width={WIDTH * SHARP} height={HEIGHT * SHARP} role="img" aria-label={label} data-left={ROWS_AT.x} />;
}
