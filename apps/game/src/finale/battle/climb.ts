import { colX, CELL, CLIMB_PITCH, CLIMB_WORLDS, HEIGHT, paintArm, paintBlank, paintBody, paintBubble, paintCountdown, paintLetter, paintPerson, paintRisingEdge, paintSparks, ROWS_AT, stamp, WIDTH, type BattleLayers } from './art.js';
import { CLIMB, turnsLeft } from './model.js';
import { ease, span, type Scene } from './scene.js';

/** The rows of the climb start further left than the battle's: they are longer. */
const LEFT = 62;
/** Where the row in view is drawn. */
const EYE_LINE = 138;
const FIRST_ROW = 10;
const x = (col: number): number => colX(col) - ROWS_AT.x + LEFT;
/** Places for those who are with you, beside your row. */
const WITH_YOU: readonly (readonly [number, number])[] = [[40, 2], [22, -3], [6, 4], [40, 22], [22, 18], [6, 25]];

/** Up through every world, with the blank page rising and the Unwriter climbing out of it. */
export function paintClimb(context: CanvasRenderingContext2D, art: BattleLayers, scene: Scene): void {
  const { world, now, reduced, camera, step, talking, beat, at } = scene;
  const { lines, cursor } = world.engine;
  const y = (line: number): number => EYE_LINE + (line - camera) * CLIMB_PITCH;
  // The village's meadow above the first world.
  for (let top = y(FIRST_ROW) - 8 - 64; top > -64; top -= 64) context.drawImage(art.ground, 0, 174 * 2, WIDTH * 2, 128, 0, top, WIDTH, 64);
  CLIMB_WORLDS.forEach((_, index) => {
    const band = art.worlds[index]; const top = Math.round((y(FIRST_ROW + index * 2) - 8) * 2) / 2;
    if (!band || top > HEIGHT || top < -48) return;
    stamp(context, band, 0, top); context.fillStyle = '#14151f'; context.fillRect(0, top, WIDTH, 1.5);
  });
  const arriving = beat?.kind === 'floor' && !reduced ? 1 - ease(span(at, 200, 1900)) : 0;
  const edge = y(scene.floor) + 19 + arriving * 150;
  const sway = reduced ? 0 : Math.round(Math.sin(now / 700) * 3) / 2;
  const left = turnsLeft(world);
  const last = lines.length - 1;
  // It takes a row with each hand.
  const hands = world.entities.filter(entity => entity.def.kind === 'unwriter').length;
  const close = left === null ? 0 : 1 - Math.min(3, left) / 3;
  // Half out of the paper, looking up at whoever is over it.
  context.save(); context.beginPath(); context.rect(-4, -4, WIDTH + 8, edge + 4); context.clip();
  paintBody(context, art, { x: 168, y: edge - 83 - close * 4 + sway, eyes: !reduced && now % 4700 < 130 ? 0.1 : 1, gaze: Math.round((scene.col - 12) / 4), scars: 0 });
  context.restore();
  paintBlank(context, edge); paintRisingEdge(context, edge);
  if (!reduced) for (let index = 0; index < 26; index++) {
    // Letters coming loose along the edge.
    const life = (now / 1500 + index * 0.137) % 1; context.globalAlpha = 1 - life; context.fillStyle = index % 3 ? '#e9ebf2' : '#8fb7e8';
    context.font = "bold 7px 'JetBrains Mono', monospace"; context.fillText('folio.txt~'[index % 10] ?? '~', (index * 53) % WIDTH, edge - 3 - life * (14 + index % 5 * 5));
  }
  context.globalAlpha = 1;
  lines.forEach((text, line) => {
    const top = y(line); if (line === 0 || top < -20 || top > HEIGHT || arriving > 0.6 && line === last) return;
    const doomed = line > last - hands && line >= FIRST_ROW;
    [...text].forEach((char, col) => {
      const shake = doomed && left === 1 && !reduced ? Math.sin(now / 45 + col) * 0.8 : 0;
      paintLetter(context, char, x(col), top + shake, line === cursor.line && col === cursor.col ? 'cursor' : doomed ? 'danger' : 'plain');
    });
    if (text === '' && line === cursor.line) { context.fillStyle = '#f7f3df'; context.fillRect(x(0), top, CELL.width - 1, CELL.height - 1.5); }
  });
  const waiting = CLIMB.find(friend => friend.step === step);
  CLIMB.forEach((friend, index) => {
    const place = WITH_YOU[index] ?? [6, 0]; const top = y(friend.line);
    if (world.flags[`last.${friend.step}`]) {
      const run = reduced ? 0 : Math.abs(Math.sin(now / 130 + index)) * Math.min(3, scene.hop);
      paintPerson(context, friend.who, place[0], y(scene.line) - 10 + place[1] - run, Math.floor(now / 700) + index);
    } else if (lines[friend.line] !== undefined && friend.line < scene.floor + 0.5) {
      const wave = friend === waiting && !reduced ? Math.abs(Math.sin(now / 200)) * 3 : 0;
      paintPerson(context, friend.who, x(friend.col) - 1.5, top - 11 - wave, 0);
      if (friend === waiting && !talking) paintBubble(context, x(friend.col) - 4, top - 34, friend.calls);
    }
  });
  paintPerson(context, 'player', x(scene.col) - 1.5, y(scene.line) - 11 - scene.hop, 0);
  if (left !== null && last >= FIRST_ROW && arriving === 0) {
    const reach = x(Math.max(6, (lines[last]?.length ?? 0) - 5)); const top = y(last);
    paintArm(context, art, reach, top - 6 + (3 - Math.min(3, left)) * -5 + sway + (left === 1 ? 14 : 0));
    if (!talking) paintCountdown(context, x(Math.min(17, lines[last]?.length ?? 0)) + 8, y(last - hands) + 5, left, left === 1 && (reduced || now % 500 < 300));
  }
  // The row it has just torn off, going up in pieces.
  const torn = scene.floor - last;
  if (torn > 0.05 && torn < 1) paintSparks(context, WIDTH / 2, edge, 1 - torn, ['#f6efd4', '#a8353b', '#e9ebf2'], 60, 110);
}
