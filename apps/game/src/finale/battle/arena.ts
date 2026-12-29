import { CELL, colX, HEIGHT, paintArm, paintBackdrop, paintBody, paintBubble, paintCountdown, paintField, paintLetter, paintPerson, rowY, WIDTH, type BattleLayers, type TileLook } from './art.js';
import { ROUNDS, roundOf, roundsWon, TAKEN_CALL, turnsLeft } from './model.js';
import { ease, FACE, FRIENDS, FRONT, GIANT, mix, span, strikeOver, type Scene } from './scene.js';
import { hurtAt, IMPACT_MS, paintBehind, paintBlow, paintRings, strikerAt, togetherAt } from './strikes.js';

/** The hand with nothing to go for. */
const IDLE = { x: 262, y: 112 } as const;
/** The rows under the first four wait below the picture. */
const ROWS_SHOWN = 4;

/** Night so deep that only what is near you shows; `hole` says where, and how far. */
function paintDark(context: CanvasRenderingContext2D, holes: readonly (readonly [number, number, number])[], strength: number): void {
  if (strength <= 0) return;
  const size = 4; const reach = (x: number, y: number): number => Math.max(...holes.map(([left, top, radius]) => 1 - Math.hypot(x - left, (y - top) * 1.2) / radius));
  context.fillStyle = '#05060f';
  for (let y = 0; y < HEIGHT; y += size) for (let x = 0; x < WIDTH; x += size) {
    const near = Math.max(0, reach(x + size / 2, y + size / 2)); context.globalAlpha = strength * (near > 0.45 ? 0.1 : near > 0.2 ? 0.45 : near > 0 ? 0.72 : 0.9);
    context.fillRect(x, y, size, size);
  }
  context.globalAlpha = 1;
}

/** The village at night, the rows, everybody, and the giant over them, unless it is drawn elsewhere. */
export function paintArena(context: CanvasRenderingContext2D, art: BattleLayers, scene: Scene, giant = true): void {
  const { world, beat, at, now, reduced, step, talking } = scene;
  const strike = beat?.kind === 'strike' ? beat.round : null; const grab = beat?.kind === 'grab' ? beat : null;
  const enter = beat?.kind === 'stand' && !reduced ? at : null;
  const round = strike ?? roundOf(step);
  const hurt = strike ? hurtAt(at) : 0;
  const landed = strike === null || at > IMPACT_MS + 200;
  const won = roundsWon(world) - (landed ? 0 : 1);
  const lampLit = Boolean(world.flags['last.lamp']) && (strike?.step !== 'lamp' || at > 700);
  paintBackdrop(context, art, lampLit);
  // It rises from behind the wood, and sways as it breathes.
  const last = strike?.step === 'dark'; const inDark = (step === 'dark' && !strike) || last;
  const sway = reduced ? 0 : Math.round(Math.sin(now / 900) * 2);
  const rise = enter === null ? 0 : (1 - ease(span(enter, 0, 2200))) * 170;
  const body = { x: GIANT.x + hurt * (last ? 26 : 16), y: GIANT.y + sway + rise + hurt * (strike?.step === 'nets' ? 12 : last ? 18 : -6) };
  const eyes = strike?.step === 'lamp' && hurt > 0.3 ? 0.15 : strike?.step === 'order' && hurt > 0.3 ? 1.5 : !reduced && now % 4700 < 130 ? 0.1 : 1;
  if (giant) paintBody(context, art, { ...body, eyes: inDark && at < IMPACT_MS ? 0 : eyes, gaze: reduced ? 0 : Math.round((colX(scene.col) - 200) / 60), scars: won });
  const left = turnsLeft(world);
  const lines = strike ? ['', ...strike.rows] : world.engine.lines;
  const target = !strike && round?.wants.test(lines[1] ?? '') ? 1 : -1;
  const hunted = target > 0 && left !== null;
  const rest = hunted ? { x: colX(Math.min(15, lines[target]?.length ?? 0) - 4), y: rowY(target) - 14 - Math.min(7, left) * 5 } : IDLE;
  const moment = { at, now, reduced, rest: IDLE };
  if (strike) paintBehind(context, strike, moment);
  paintField(context, art);

  const dark = !inDark ? 0 : last ? 1 - ease(span(at, 500, IMPACT_MS)) : 1;
  const here = lines.findIndex(row => row === 'it is here');
  if (dark > 0) {
    paintDark(context, [[colX(scene.col) + 6, rowY(Math.max(1, scene.line)) + 4, 46], [60, 190, 52]], dark);
    // Its eyes are all that is left of it.
    context.globalAlpha = dark; context.fillStyle = '#e8edf5'; const drift = reduced ? 0 : Math.round(Math.sin(now / 1300) * 22);
    for (const x of [-14, 4]) context.fillRect(FACE.x + x + drift, FACE.y - 4, 7, now % 3100 < 120 ? 1 : 7);
    context.globalAlpha = 1;
    if (here > 0 && !reduced) paintRings(context, colX(8), rowY(here) + 7, now, dark);
  }
  const over = strike ? strikeOver(at) : 0; const gone = strike?.mended ?? 0;
  const { cursor, mode } = world.engine;
  const shift = Math.max(0, scene.line - ROWS_SHOWN) * CELL.pitch;
  lines.forEach((text, line) => {
    if (line === 0 || line > ROWS_SHOWN + Math.ceil(shift / CELL.pitch)) return;
    const mended = line <= gone;
    const top = rowY(line) - shift - (mended ? over * 40 : over * gone * CELL.pitch);
    if (mended && over === 1) return;
    [...text].forEach((char, col) => {
      const under = !strike && !grab && line === cursor.line && col === cursor.col;
      const pulse = line === target && !reduced && left !== null && left <= 2 ? Math.sin(now / 90 + col) * 0.8 : 0;
      const lift = mended && !reduced ? -Math.max(0, Math.sin(span(at, col * 25, col * 25 + 260) * Math.PI)) * 6 : pulse;
      const look: TileLook = under ? 'cursor' : mended || (last && line === here && col > 5) ? 'won' : line === target && hunted ? 'danger' : 'plain';
      context.globalAlpha = mended ? 1 - over : 1;
      paintLetter(context, char, colX(col), top + lift, look);
      if (dark > 0 && !under && line !== target && !(line === here && col > 5)) { context.globalAlpha = 0.62 * dark; context.fillStyle = '#05060f'; context.fillRect(colX(col), top - 1, CELL.width, CELL.height + 3); }
      context.globalAlpha = 1;
    });
    if (!strike && line === cursor.line && cursor.col >= text.length) {
      context.globalAlpha = mode === 'insert' && now % 900 > 500 ? 0.3 : 1; context.fillStyle = '#f7f3df'; context.fillRect(colX(cursor.col), top, mode === 'insert' ? 1.5 : CELL.width - 1, CELL.height - 1.5); context.globalAlpha = 1;
    }
  });
  if (hunted && !talking) paintCountdown(context, colX(Math.max(lines[target]?.length ?? 0, cursor.line === target ? cursor.col + 2 : 0)) + 6, rowY(target), left, left <= 2 && (reduced || now % 500 < 300));

  const nextUp = strike ? ROUNDS[ROUNDS.indexOf(strike) + 1]?.who : undefined;
  FRIENDS.forEach(([name, x, y], index) => {
    const appear = enter === null ? 1 : span(enter, 1500 + index * 110, 1700 + index * 110); if (appear === 0) return;
    // The next one steps up while the last one goes home.
    const forward = strike ? (nextUp === name ? ease(span(at, 3000, 3500)) : 0) : round?.who === name ? 1 : 0;
    const [across, top] = strike && last && !reduced ? togetherAt(index, at) : strike?.who === name ? strikerAt(strike, at, reduced) : [mix(x, FRONT[0], forward), mix(y, FRONT[1], forward)];
    const cheer = strike && at > 1300 && strike.who !== name && !last && !reduced ? Math.abs(Math.sin(now / 110 + index)) * 4 : 0;
    const afraid = hunted && left <= 2 && !reduced ? Math.sin(now / 40 + index * 2) * 0.6 : 0;
    paintPerson(context, name, across + afraid, top - (1 - appear) * 10 - cheer, reduced ? 0 : Math.floor(now / 700) + index);
  });
  if (round && !strike && !talking && enter === null) {
    if (target < 0) paintBubble(context, FRONT[0], FRONT[1] - 22, TAKEN_CALL);
    else if (left !== null && mode !== 'insert') paintBubble(context, FRONT[0], FRONT[1] - 22, left === 1 ? round.hurry : round.calls);
  }
  paintPerson(context, 'player', colX(scene.col) - 1.5, rowY(Math.max(1, scene.line)) - shift - 11 - scene.hop - over * (strike && strike.stand.line > gone ? gone * CELL.pitch : 0), 0);

  if (!giant) return;
  if (strike) paintBlow(context, art, strike, moment);
  else if (enter === null && grab) {
    const down = ease(span(at, 0, 180)); const up = ease(span(at, 420, 1100));
    [...grab.text].forEach((char, col) => paintLetter(context, char, colX(col) + up * (col - 8) * 2, rowY(grab.line) - up * (110 + col % 3 * 14), 'danger'));
    paintArm(context, art, colX(Math.min(15, grab.text.length) - 4) + up * 40, rowY(grab.line) - 20 + down * 22 - up * 110);
  } else if (enter === null && dark === 0) paintArm(context, art, rest.x, rest.y + sway);
  else if (dark > 0 && hunted && left === 1) paintArm(context, art, rest.x, rest.y + sway);
  if (strike?.answer && at > 2700) paintBubble(context, FACE.x - 60, FACE.y + 34, strike.answer);
  const flash = reduced || !strike ? 0 : (last ? 0.95 : strike.step === 'lamp' ? 0.7 : 0.4) * span(at, IMPACT_MS - 60, IMPACT_MS) * (1 - span(at, IMPACT_MS, IMPACT_MS + (last ? 500 : 240)));
  if (flash > 0) { context.globalAlpha = flash; context.fillStyle = '#fff3c8'; context.fillRect(-8, -8, WIDTH + 16, HEIGHT + 16); context.globalAlpha = 1; }
  const pain = grab && !reduced ? 0.4 * (1 - span(at, 180, 700)) * span(at, 120, 180) : 0;
  if (pain > 0) { context.globalAlpha = pain; context.fillStyle = '#c22f3a'; context.fillRect(-8, -8, WIDTH + 16, HEIGHT + 16); context.globalAlpha = 1; }
}
