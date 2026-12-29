import { FINE_SCALE, paintArm, paintBody, paintPerson, paintSparks, prepareBattle, type BattleLayers } from '../finale/battle/art.js';
import { FINE_DETAIL } from '../scene/fine/grid.js';
import { paintGround, paintLetters, paintNight, paintPaper, paintTops } from '../scene/fine/picture.js';
import { positionHash } from '../scene/terrain/life.js';
import { TABLEAU_TILE } from '../scene/terrain/tableau.js';
import { GROUND_TOP, paintSky, TITLE_HEIGHT, TITLE_ROWS, TITLE_WIDTH } from './scene.js';

/**
 * What the game is about, before the first key: the Unwriter tears the village off its page with `dd`, everybody runs,
 * and Tilde runs the other way and presses `u`. Over and over, until somebody plays.
 */
export const LOOP_MS = 15000;
const TEAR_FROM = 400; const TEAR_TO = 5600; const PRESS = 7000; const HEALED = 8000; const HOME_FROM = 10200; const HOME_TO = 13600;
/** The moment shown when nothing may move: the key is down and the hand is over it. */
export const STILL_MS = PRESS - 60;
/** The first column that is gone: at rest, and at its worst. */
const EDGE_REST = 22.4; const EDGE_WORST = 15.4;
/** A tile shows its letter this many columns before it goes. */
const LETTERS_WIDE = 1.9;
const DELETE_EVERY = 1300;
/** The widest key with its words, so it never leaves the picture. */
const KEY_ROOM = 112;

const held = (value: number): number => Math.max(0, Math.min(1, value));
const ease = (value: number): number => { const part = held(value); return part * part * (3 - 2 * part); };
const span = (at: number, from: number, to: number): number => held((at - from) / (to - from));
const mix = (from: number, to: number, part: number): number => from + (to - from) * part;

/** The column the page is torn back to. It goes in jerks: one for every `dd`. */
export function edgeAt(at: number): number {
  if (at >= PRESS) return mix(EDGE_WORST, EDGE_REST, ease(span(at, PRESS, HEALED)));
  const jerks = (TEAR_TO - TEAR_FROM) / DELETE_EVERY; const done = span(at, TEAR_FROM, TEAR_TO) * jerks;
  return mix(EDGE_REST, EDGE_WORST, (Math.floor(done) + ease((done % 1) * 2.4)) / jerks);
}
/** How far a cell has been unwritten: 0 whole, 1 its letter shows, 2 blank page. */
export function cellAt(line: number, col: number, at: number): 0 | 1 | 2 {
  const depth = col - edgeAt(at) + (positionHash(line, col) % 100) / 70 - 0.7 - Math.abs(line - 4) * 0.12;
  return depth > 0 ? 2 : depth > -LETTERS_WIDE ? 1 : 0;
}

/** Who lives there: where they stand, where they stop running, and when they start. */
const PEOPLE = [
  { name: 'pell', home: [282, 132], safe: [156, 166], from: 700, ms: 3000 }, { name: 'kit', home: [312, 168], safe: [194, 186], from: 500, ms: 2900 },
  { name: 'lamplighter', home: [258, 150], safe: [136, 146], from: 1700, ms: 2600 }, { name: 'mira', home: [300, 198], safe: [168, 206], from: 1000, ms: 3200 },
  { name: 'elder', home: [246, 186], safe: [206, 166], from: 1300, ms: 4200 }, { name: 'wren', home: [330, 146], safe: [140, 188], from: 300, ms: 2700 },
] as const;
/** Too slow, every time: gone with their house, and back with it. */
const CAUGHT = { name: 'mason', x: 336, y: 186 } as const;
const TILDE = { home: [176, 144], stand: [204, 148] } as const;

export interface DramaLayers { readonly sky: HTMLCanvasElement; readonly bare: HTMLCanvasElement; readonly world: HTMLCanvasElement; readonly letters: HTMLCanvasElement; readonly battle: BattleLayers }
export function prepareDrama(): DramaLayers | null {
  const layer = (paint: (context: CanvasRenderingContext2D) => void): HTMLCanvasElement | null => {
    const canvas = document.createElement('canvas'); canvas.width = TITLE_WIDTH * FINE_DETAIL; canvas.height = TITLE_HEIGHT * FINE_DETAIL;
    const context = canvas.getContext('2d'); if (!context) return null;
    context.scale(FINE_DETAIL, FINE_DETAIL); paint(context); return canvas;
  };
  const sky = layer(paintSky); const bare = layer(context => paintGround(context, TITLE_ROWS, GROUND_TOP));
  const world = layer(context => { paintGround(context, TITLE_ROWS, GROUND_TOP); paintTops(context, TITLE_ROWS, GROUND_TOP); });
  const letters = layer(context => { paintNight(context, TITLE_WIDTH, TITLE_HEIGHT); paintLetters(context, TITLE_ROWS, GROUND_TOP); });
  const battle = prepareBattle();
  return sky && bare && world && letters && battle ? { sky, bare, world, letters, battle } : null;
}

/** A key as the game draws them, pressed or not, with what it does beside it. */
function paintKey(context: CanvasRenderingContext2D, x: number, y: number, key: string, note: string, evil: boolean, down: boolean): void {
  const [face, side, ink] = evil ? ['#a8353b', '#5d1a24', '#fff3e6'] : ['#fdf6df', '#a9a08a', '#22242f'];
  context.font = "bold 13px 'JetBrains Mono', monospace"; const wide = Math.ceil(context.measureText(key).width) + 12; const drop = down ? 2 : 0;
  context.fillStyle = '#14151f'; context.fillRect(x - 1, y - 1 + drop, wide + 2, 23 - drop);
  context.fillStyle = side; context.fillRect(x, y + drop, wide, 21 - drop);
  context.fillStyle = face; context.fillRect(x, y + drop, wide, 17);
  context.fillStyle = ink; context.fillText(key, x + 6, y + 13 + drop);
  context.font = "11px 'Jersey 15', sans-serif"; const noted = Math.ceil(context.measureText(note).width) + 8;
  context.fillStyle = '#14151f'; context.fillRect(x + wide + 1, y + 3, noted, 14);
  context.fillStyle = evil ? '#ffb4a8' : '#ffe9a8'; context.fillText(note, x + wide + 5, y + 13.5);
}
function mirrored(context: CanvasRenderingContext2D, name: string, x: number, y: number, frame: number): void {
  context.save(); context.translate(x + 16, y); context.scale(-1, 1); paintPerson(context, name, 0, 0, frame); context.restore();
}

/** One moment of the loop. `at` is in milliseconds, from 0 to LOOP_MS. */
export function paintDrama(context: CanvasRenderingContext2D, { sky, bare, world, letters, battle }: DramaLayers, at: number, still: boolean): void {
  const tile = TABLEAU_TILE;
  const copy = (source: HTMLCanvasElement, x: number, y: number, width: number, height: number): void =>
    context.drawImage(source, x * FINE_DETAIL, y * FINE_DETAIL, width * FINE_DETAIL, height * FINE_DETAIL, x, y, width, height);
  const snap = (value: number): number => Math.round(value * FINE_SCALE) / FINE_SCALE;
  const tearing = at > TEAR_FROM && at < TEAR_TO; const beat = (at - TEAR_FROM) % DELETE_EVERY;
  const thrown = ease(span(at, PRESS, PRESS + 260)) * (1 - ease(span(at, HEALED + 800, LOOP_MS - 600)));
  const shake = still ? 0 : tearing && beat < 260 ? 1.4 * (1 - beat / 260) : at > PRESS && at < PRESS + 400 ? 3 * (1 - (at - PRESS) / 400) : 0;
  context.save(); context.translate(snap(Math.sin(at / 17) * shake), snap(Math.cos(at / 13) * shake));
  copy(sky, 0, 0, TITLE_WIDTH, TITLE_HEIGHT);
  // Its shadow takes the light out of the evening.
  const gloom = 0.34 * (1 - thrown * 0.8); context.globalAlpha = gloom; context.fillStyle = '#141029'; context.fillRect(-4, -4, TITLE_WIDTH + 8, GROUND_TOP + 8); context.globalAlpha = 1;
  const sway = still ? 0 : Math.sin(at / LOOP_MS * Math.PI * 8) * 2;
  paintBody(context, battle, { x: 182 + thrown * 22, y: snap(-16 + sway + thrown * 26), eyes: thrown > 0.4 ? 0.2 : !still && at % 4100 < 130 ? 0.1 : 1, gaze: -3, scars: 0 });

  const state = (line: number, col: number): 0 | 1 | 2 => cellAt(line, col, at);
  TITLE_ROWS.forEach((row, line) => [...row].forEach((_, col) => {
    const x = col * tile; const y = GROUND_TOP + line * tile; const now = state(line, col);
    // Crowns and roofs stand over the row behind them, and go with their own.
    if (line === 0 && now === 0) copy(world, x, y - tile / 2, tile, tile / 2);
    if (now === 2) paintPaper(context, x, y, tile, tile, { left: col > 0 && state(line, col - 1) !== 2 });
    else if (now === 1) copy(letters, x, y, tile, tile);
    else {
      copy(world, x, y, tile, tile / 2);
      copy(line + 1 < TITLE_ROWS.length && state(line + 1, col) !== 0 ? bare : world, x, y + tile / 2, tile, tile / 2);
    }
  }));
  context.globalAlpha = gloom * 0.7; context.fillStyle = '#141029'; context.fillRect(-4, GROUND_TOP, TITLE_WIDTH + 8, TITLE_HEIGHT); context.globalAlpha = 1;

  const edge = edgeAt(at) * tile;
  // Letters coming off the edge, and going back into it.
  context.font = "bold 9px 'JetBrains Mono', monospace";
  for (let index = 0; index < 34; index++) {
    const seed = positionHash(index, 3); const life = ((at / 1700 + (seed % 100) / 100) % 1 + 1) % 1; const way = at >= PRESS && at < HEALED ? 1 - life : life;
    context.globalAlpha = Math.sin(life * Math.PI) * (tearing || (at >= PRESS && at < HEALED) ? 1 : 0.45); context.fillStyle = seed % 3 ? '#2b2836' : '#a8353b';
    context.fillText('THO.~dwjkhl'[seed % 11] ?? '~', snap(edge + 4 + way * (18 + (seed >> 4) % 90)), snap(GROUND_TOP + 14 + (seed >> 9) % 140 - way * 40));
  }
  context.globalAlpha = 1;

  const lost = state(Math.floor((CAUGHT.y + 8 - GROUND_TOP) / tile), Math.floor(CAUGHT.x / tile));
  if (lost === 0) paintPerson(context, CAUGHT.name, CAUGHT.x + (tearing && !still ? snap(Math.sin(at / 40)) : 0), CAUGHT.y, 0);
  else if (at < PRESS) paintSparks(context, CAUGHT.x + 8, CAUGHT.y + 6, span(at, 900, 2300), ['#8d8c86', '#2b2836', '#a8353b'], 50, 34);
  const cheer = at > HEALED && at < HOME_FROM && !still;
  const cast = PEOPLE.map((person, index) => {
    const away = ease(span(at, person.from, person.from + person.ms)); const back = ease(span(at, HOME_FROM + index * 120, HOME_TO + index * 120)); const out = away * (1 - back);
    const moving = (out > 0.02 && out < 0.98) && !still;
    const hop = moving ? Math.abs(Math.sin(at / 75 + index)) * 4 : cheer ? Math.abs(Math.sin(at / 110 + index)) * 5 : 0;
    return { ...person, index, moving: moving && back === 0, x: mix(person.home[0], person.safe[0], out), y: mix(person.home[1], person.safe[1], out), hop };
  });
  const goes = ease(span(at, 5000, 6100)) * (1 - ease(span(at, HOME_FROM, HOME_TO)));
  const tilde = { x: mix(TILDE.home[0], TILDE.stand[0], goes), y: mix(TILDE.home[1], TILDE.stand[1], goes) };
  for (const { name, x, y, hop, moving, index } of [...cast].sort((one, other) => one.y - other.y)) {
    if (moving) for (let puff = 0; puff < 3; puff++) { context.globalAlpha = 0.5 - puff * 0.14; context.fillStyle = '#d9c7a0'; context.fillRect(snap(x + 14 + puff * 5), snap(y + 14 - puff), 3 - puff * 0.5, 3 - puff * 0.5); }
    context.globalAlpha = 1; paintPerson(context, name, x, y - hop, still ? 0 : Math.floor(at / 640) + index);
  }
  const step = goes > 0.02 && goes < 0.98 && !still ? 8 + Math.floor(at / 110) % 2 : 7;
  mirrored(context, 'player', tilde.x, tilde.y - (cheer ? Math.abs(Math.sin(at / 120)) * 5 : 0), step);

  // The hand: over each piece as it goes, then over Tilde, then gone.
  const reach = ease(span(at, TEAR_TO, PRESS - 100)); const strike = tearing && !still ? Math.max(0, 1 - beat / 420) : 0;
  const palm = { x: mix(edge + 22, 246, reach), y: mix(134 + Math.sin(at / 700) * 8 + strike * 16, 118, reach) };
  paintArm(context, battle, snap(mix(palm.x, 344, thrown)), snap(mix(palm.y, 74, thrown)));
  if (tearing) paintKey(context, snap(Math.min(palm.x - 58, TITLE_WIDTH - KEY_ROOM)), snap(palm.y - 38), 'dd', 'deletes a row', true, beat < 300);
  if (at > PRESS - 700 && at < HEALED + 900) paintKey(context, snap(tilde.x - 34), snap(tilde.y - 40), 'u', 'takes it back', false, at >= PRESS - 80);
  const light = span(at, PRESS, HEALED + 500);
  paintSparks(context, tilde.x + 16, tilde.y, light, ['#ffd766', '#fff7dc', '#8fd3e8'], 150, 190);
  const flash = still ? 0 : 0.6 * span(at, PRESS - 40, PRESS) * (1 - span(at, PRESS, PRESS + 380));
  if (flash > 0) { context.globalAlpha = flash; context.fillStyle = '#fff3c8'; context.fillRect(-8, -8, TITLE_WIDTH + 16, TITLE_HEIGHT + 16); context.globalAlpha = 1; }
  context.restore();
}
