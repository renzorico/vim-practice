import { useEffect, useRef, type MutableRefObject } from 'react';
import type { WorldEvent, WorldState } from '@escape/world';
import type { Cue } from '../../audio/cues.js';
import { synth } from '../../audio/synth.js';
import { paintArena } from './arena.js';
import { HEIGHT, prepareBattle, SHARP, WIDTH, type BattleLayers } from './art.js';
import { paintClimb } from './climb.js';
import { beatFor, beatMs, phaseOf, stillAt, STRIKE_MS, type Beat } from './model.js';
import { paintHome, paintPage, paintWipe } from './page.js';
import { span, type Scene } from './scene.js';
import { IMPACT_MS } from './strikes.js';

const FRAME_MS = 33;
const WALK_MS = 70;
const CAMERA_MS = 190;
const FLOOR_MS = 170;

/** How far the picture shakes, in field pixels. */
function shakeOf({ beat, at, reduced }: Scene): number {
  if (reduced || !beat) return 0;
  switch (beat.kind) {
    case 'strike': return at > STRIKE_MS ? (at < STRIKE_MS + 1500 ? 1.2 : at < STRIKE_MS + 4200 ? 1.6 : 0) : at > IMPACT_MS ? (beat.round.step === 'dark' ? 5 : 3) * (1 - span(at, IMPACT_MS, 1800)) : 0;
    case 'grab': return at > 180 ? 2.5 * (1 - span(at, 180, 520)) : 0;
    case 'stand': return at < 2000 ? 1 : 0;
    case 'floor': return at < 1700 ? 1.2 : 0;
    default: return 0;
  }
}
function paint(context: CanvasRenderingContext2D, art: BattleLayers, scene: Scene): void {
  const { world, beat, at, now } = scene;
  context.setTransform(SHARP, 0, 0, SHARP, 0, 0); context.imageSmoothingEnabled = false; context.globalAlpha = 1; context.textAlign = 'left';
  context.fillStyle = phaseOf(world) === 'page' && beat?.kind !== 'strike' ? '#f6efd4' : '#0d1030'; context.fillRect(0, 0, WIDTH, HEIGHT);
  const shake = shakeOf(scene);
  context.save();
  context.translate(Math.round(Math.sin(now / 17) * shake * 2) / 2, Math.round(Math.cos(now / 13) * shake * 2) / 2);
  if (beat?.kind === 'home' || world.status === 'cleared') paintHome(context, art, beat ? scene : { ...scene, at: beatMs({ kind: 'home' }) });
  else if (beat?.kind === 'strike') (at < STRIKE_MS || beat.round.step !== 'dark' ? paintArena : paintWipe)(context, art, scene);
  else ({ climb: paintClimb, arena: paintArena, page: paintPage })[phaseOf(world)](context, art, scene);
  context.restore();
}
/** What is heard with a beat. */
function cuesOf(beat: Beat): readonly Cue[] {
  const crunch = (...offsets: readonly number[]): readonly Cue[] => offsets.map(offsetMs => ({ kind: 'delete', offsetMs, row: true }));
  switch (beat.kind) {
    case 'floor': case 'stand': return crunch(0, 450, 900, 1350);
    case 'grab': case 'again': return [{ kind: 'hit', offsetMs: 180 }, ...crunch(420)];
    case 'hood': return [{ kind: 'undo', offsetMs: 700 }, { kind: 'land', offsetMs: 2300 }, { kind: 'trigger', offsetMs: 2700 }];
    case 'home': return [{ kind: 'lever', offsetMs: 300 }, { kind: 'trigger', offsetMs: 700 }, { kind: 'clear', offsetMs: 2300 }, { kind: 'star', offsetMs: 3200 }, { kind: 'star', offsetMs: 4000 }, { kind: 'clear', offsetMs: 5200 }];
    case 'strike': return [{ kind: 'lever', offsetMs: 250 }, { kind: 'trigger', offsetMs: 700 }, { kind: 'hit', offsetMs: IMPACT_MS }, { kind: 'clear', offsetMs: 1500 },
      ...(beat.round.step === 'dark' ? [{ kind: 'hit', offsetMs: STRIKE_MS + 250 } as const, ...crunch(STRIKE_MS + 1500, STRIKE_MS + 2000, STRIKE_MS + 2500, STRIKE_MS + 3000, STRIKE_MS + 3500, STRIKE_MS + 4000)] : [])];
  }
}

interface Showing { beat: Beat | null; since: number; line: number; col: number; camera: number; floor: number }
const opening = (world: WorldState): Showing => {
  const { cursor, lines } = world.engine;
  return { beat: phaseOf(world) === 'climb' ? { kind: 'floor' } : null, since: performance.now(), line: cursor.line, col: cursor.col, camera: cursor.line, floor: lines.length - 1 };
};

/** The finale. The stage under it is an ordinary field stage: this only shows it. `busy` is true while a beat plays, and keys wait. */
export function BattleView({ world, events, step, talking, busy, onPlaying, covered = false, label }: {
  readonly world: WorldState; readonly events: readonly WorldEvent[]; readonly step: string | undefined; readonly talking: boolean;
  readonly onPlaying?: (playing: boolean) => void;
  readonly busy?: MutableRefObject<boolean> | undefined; /** Nothing starts until it can be seen. */ readonly covered?: boolean; readonly label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ world, step, talking }); latest.current = { world, step, talking };
  const show = useRef(opening(world));
  const told = useRef(onPlaying); told.current = onPlaying;
  /** Without a canvas nothing is shown, and nobody has to wait for it. */
  const painting = useRef(false);
  const before = useRef(world);
  const hidden = useRef(covered); hidden.current = covered;
  useEffect(() => {
    if (!covered && show.current.beat?.kind === 'floor') return synth.play(cuesOf({ kind: 'floor' }));
  }, [covered]);
  useEffect(() => {
    const beat = beatFor(events, before.current, world);
    // Started again: whatever was being shown belongs to the attempt before.
    if (world.turn < before.current.turn) show.current = opening(world);
    before.current = world;
    if (!beat || !painting.current) return;
    Object.assign(show.current, { beat, since: performance.now() });
    if (busy) busy.current = true;
    if (canvas.current) canvas.current.dataset.playing = 'true';
    told.current?.(true);
    return synth.play(cuesOf(beat));
  // A beat belongs to the change that asked for it; the same world again asks for nothing.
  }, [events, world, busy]);
  useEffect(() => {
    const context = canvas.current?.getContext('2d'); const art = prepareBattle();
    if (!context || !art) return;
    painting.current = true;
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let last = performance.now();
    const draw = (): void => {
      const reduced = motion?.matches ?? false;
      const now = performance.now(); const passed = Math.min(100, now - last); last = now;
      const state = show.current; const current = latest.current; const { cursor, lines } = current.world.engine;
      if (hidden.current) state.since = now;
      const at = now - state.since;
      const settles = (kind: Beat['kind']): boolean => kind === 'strike' || kind === 'grab' || kind === 'stand';
      if (state.beat && at >= (reduced && !settles(state.beat.kind) ? 600 : beatMs(state.beat))) {
        // The rows have moved up under Tilde meanwhile: nothing to walk.
        if (settles(state.beat.kind)) Object.assign(state, { line: cursor.line, col: cursor.col });
        state.beat = null;
        told.current?.(false);
      }
      if (busy) busy.current = state.beat !== null;
      if (canvas.current) Object.assign(canvas.current.dataset, { playing: String(state.beat !== null), phase: phaseOf(current.world) });
      const goal = state.beat?.kind === 'strike' ? state.beat.round.stand : cursor;
      const towards = (from: number, to: number, ms: number): number => reduced ? to : from + (to - from) * (1 - Math.exp(-passed / ms));
      const far = Math.hypot((goal.line - state.line) * 1.5, goal.col - state.col);
      state.line = towards(state.line, goal.line, WALK_MS); state.col = towards(state.col, goal.col, WALK_MS);
      state.camera = towards(state.camera, cursor.line, CAMERA_MS); state.floor = towards(state.floor, lines.length - 1, FLOOR_MS);
      paint(context, art, { ...current, beat: state.beat, at: reduced && state.beat ? stillAt(state.beat, at) : at, now, reduced, line: state.line, col: state.col, camera: state.camera, floor: state.floor, hop: Math.min(9, far * 1.6) });
    };
    draw();
    const timer = window.setInterval(draw, FRAME_MS);
    return () => { window.clearInterval(timer); painting.current = false; if (busy) busy.current = false; };
  }, [busy]);
  return <canvas ref={canvas} className="battle-view" width={WIDTH * SHARP} height={HEIGHT * SHARP} role="img" aria-label={label} />;
}
