import { colX, FINE_SCALE, HEIGHT, LAMP, paintArm, paintBeam, paintBubble, paintLine, paintSparks, rowY, stamp, WIDTH, type BattleLayers } from './art.js';
import type { Round } from './model.js';
import { ease, FACE, FRIENDS, FRONT, mix, span } from './scene.js';

/** The blow lands here in every round. */
export const IMPACT_MS = 1000;
/** The light runs on past the face, off the picture. */
const BEAM_LENGTH = 1.9;
const SPARKS = ['#fff3c8', '#ffd766', '#ffffff', '#f4a259'] as const;
interface Moment { readonly at: number; readonly now: number; readonly reduced: boolean; readonly rest: { readonly x: number; readonly y: number } }
const home = (name: string): readonly [number, number] => { const friend = FRIENDS.find(([who]) => who === name); return friend ? [friend[1], friend[2]] : [0, 0]; };
const arc = (from: readonly [number, number], to: readonly [number, number], part: number, height: number): readonly [number, number] =>
  [mix(from[0], to[0], part), mix(from[1], to[1], part) - Math.sin(part * Math.PI) * height];

/** How hard the giant is thrown back, 0 to 1. */
export const hurtAt = (at: number): number => ease(span(at, IMPACT_MS, IMPACT_MS + 200)) * (1 - ease(span(at, 2400, 3100)));

/** Where a friend is while striking: out to where they act, and home again. */
export function strikerAt(round: Round, at: number, reduced: boolean): readonly [number, number] {
  const from = FRONT; const place = home(round.who); const out = reduced ? 1 : ease(span(at, 200, 650)); const back = ease(span(at, 2700, 3200));
  const to: readonly [number, number] = ({ lamp: [176, 126], rubble: [214, 128], leap: [196, 118], nets: [300, 214], order: [150, 126], dark: [112, 176] } as const)[round.step as 'lamp'] ?? FRONT;
  return back > 0 ? arc(to, place, back, 18) : arc(from, to, out, 30);
}
/** What lies behind the field: the light of the lamp. */
export function paintBehind(context: CanvasRenderingContext2D, round: Round, { at, reduced }: Moment): void {
  if (round.step === 'lamp' && at > 700) paintBeam(context, LAMP.x + (FACE.x - LAMP.x) * BEAM_LENGTH, LAMP.y + (FACE.y - LAMP.y) * BEAM_LENGTH, reduced ? 1 : ease(span(at, 700, IMPACT_MS)), 1 - ease(span(at, 2200, 2700)));
}
/** The hand, and what is done to it. */
export function paintBlow(context: CanvasRenderingContext2D, art: BattleLayers, round: Round, moment: Moment): void {
  const { at, now, reduced, rest } = moment;
  const hurt = hurtAt(at);
  const struck = span(at, IMPACT_MS, IMPACT_MS + 1000);
  switch (round.step) {
    case 'lamp':
      // Blinded, it throws the hand over its eyes.
      paintArm(context, art, mix(rest.x, FACE.x + 6, hurt), mix(rest.y, FACE.y - 2, hurt)); paintSparks(context, FACE.x, FACE.y, struck, SPARKS); break;
    case 'rubble': {
      const under = { x: 250, y: rowY(1) + 6 };
      paintArm(context, art, mix(rest.x, under.x, hurt), mix(rest.y, under.y, ease(span(at, 850, IMPACT_MS)) * (1 - ease(span(at, 2400, 3100)))));
      [[-12, 0, 0], [12, 70, 3], [0, 150, -14], [26, 220, -6]].forEach(([dx = 0, late = 0, dy = 0]) => {
        const fall = span(at, 620 + late, IMPACT_MS + late); const off = span(at, 2300, 2900); if (fall === 0) return;
        const bounce = fall === 1 ? Math.max(0, Math.sin(span(at, IMPACT_MS + late, IMPACT_MS + late + 240) * Math.PI)) * 5 : 0;
        context.save(); context.beginPath(); context.rect(0, -40, WIDTH, HEIGHT + 60); context.clip();
        stamp(context, art.boulder, Math.round((under.x - 14 + dx + off * dx * 5) * 2) / 2, Math.round((mix(-40, under.y - 18 + dy, fall * fall) - bounce + off * off * 120) * 2) / 2); context.restore();
      });
      paintSparks(context, under.x, under.y + 6, struck, ['#b8ab95', '#958875', '#e9ebf2'], 80, 70); break;
    }
    case 'leap': {
      // It comes down where you no longer are; a vine is round the wrist before it can lift.
      const down = ease(span(at, 450, 700)); const pulled = ease(span(at, IMPACT_MS, 1350)) * (1 - ease(span(at, 2500, 3100)));
      const slam = { x: colX(3), y: rowY(1) - 4 }; const up = { x: 262, y: 50 };
      const x = mix(mix(rest.x, slam.x, down), up.x, ease(span(at, IMPACT_MS, 1350))); const y = mix(mix(rest.y, slam.y, down), up.y, ease(span(at, IMPACT_MS, 1350)));
      const free = ease(span(at, 2500, 3100));
      paintArm(context, art, mix(x, rest.x, free) + (pulled > 0 && !reduced ? Math.sin(now / 40) * 1.5 : 0), mix(y, rest.y, free));
      if (at > 800 && at < 2500) { const reach = span(at, 800, IMPACT_MS); paintLine(context, [200, -4], [mix(200, x + 8, reach), mix(-4, y, reach)], '#7fb069', 2, (1 - pulled) * 16); paintLine(context, [201.5, -4], [mix(201.5, x + 9, reach), mix(-4, y + 1, reach)], '#3f6b3a', 1, (1 - pulled) * 16); }
      paintSparks(context, slam.x, slam.y + 10, span(at, 700, 1500), ['#6d9b58', '#b98f62', '#e9ebf2'], 60, 60); break;
    }
    case 'nets': {
      const grab = ease(span(at, 400, 700)); const dragged = ease(span(at, 1200, 1700)) * (1 - ease(span(at, 2500, 3100)));
      const x = mix(rest.x, colX(12), grab); const y = mix(rest.y, rowY(2) - 2, grab) + dragged * 34; const free = ease(span(at, 2500, 3100));
      const hand = { x: mix(x, rest.x, free) + (dragged > 0.9 && !reduced ? Math.sin(now / 35) * 2 : 0), y: mix(y, rest.y, free) };
      paintArm(context, art, hand.x, hand.y);
      const drop = ease(span(at, 750, IMPACT_MS));
      if (drop > 0 && free < 0.5) {
        const top = mix(-60, hand.y - 34, drop);
        for (let line = 0; line <= 8; line++) { paintLine(context, [hand.x - 30 + line * 9, top], [hand.x - 38 + line * 11, top + 58], '#e8d6a0', 1, 5); paintLine(context, [hand.x - 32 - line, top + line * 7], [hand.x + 44 + line, top + line * 7], '#c9a85c', 1, 5); }
        paintLine(context, [308, 218], [hand.x + 34, top + 56], '#e8d6a0', 1.5, 6);
      }
      paintSparks(context, hand.x, hand.y, struck, ['#7fc4d8', '#e8d6a0', '#ffffff'], 70, 60); break;
    }
    case 'order': {
      // It has to do what is written: the hand opens, and what it took comes out.
      const open = ease(span(at, 500, 900)) * (1 - ease(span(at, 2700, 3200)));
      paintArm(context, art, mix(rest.x, 268, open) + (open > 0.5 && !reduced ? Math.sin(now / 50) : 0), mix(rest.y, 128, open));
      [...'let them go'].forEach((char, index) => {
        const fly = ease(span(at, 350 + index * 35, IMPACT_MS + index * 20)); if (fly === 0 || fly === 1) return;
        const [x, y] = arc([colX(5 + index), rowY(1)], [FACE.x - 20 + index * 4, FACE.y], fly, 30); context.font = "bold 12px 'JetBrains Mono', monospace"; context.fillStyle = '#ffd766'; context.fillText(char, x, y);
      });
      for (let index = 0; index < 64 && at > IMPACT_MS; index++) {
        const go = span(at, IMPACT_MS + index * 18, IMPACT_MS + 1100 + index * 18); if (go === 0 || go === 1) continue;
        const [x, y] = arc([FACE.x + index % 7 - 3, FACE.y + index % 5], [(index * 67) % 300, 96 + (index * 29) % 60], ease(go), 40 + index % 4 * 12);
        context.globalAlpha = Math.sin(go * Math.PI); context.fillStyle = ['#ffe9a8', '#fff7dc', '#8fd3e8'][index % 3] ?? '#ffffff'; context.fillRect(Math.round(x * 2) / 2, Math.round(y * 2) / 2, 2.5, 2.5);
        context.globalAlpha *= 0.3; context.fillRect(Math.round(x * 2) / 2 - 1.5, Math.round(y * 2) / 2 - 1.5, 5.5, 5.5);
      }
      context.globalAlpha = 1; break;
    }
    default: {
      // Everybody at once, out of the dark.
      paintArm(context, art, mix(rest.x, 330, hurt), mix(rest.y, 150, hurt));
      paintSparks(context, FACE.x - 10, FACE.y + 6, struck, SPARKS, 160, 110); paintSparks(context, FACE.x - 10, FACE.y + 6, span(at, 1300, 2500), ['#8fd3e8', '#7fb069', '#f4a259', '#ffffff'], 120, 150);
    }
  }
  const [x, y] = strikerAt(round, at, reduced);
  if (at > 600 && at < 2500) paintBubble(context, round.step === 'dark' ? 206 : x + 4, round.step === 'dark' ? 112 : y - 24, round.strike);
}
/** Where everybody jumps in the last blow, round the face. */
export function togetherAt(index: number, at: number): readonly [number, number] {
  const from: readonly [number, number] = [FRIENDS[index]?.[1] ?? 0, FRIENDS[index]?.[2] ?? 0]; const turn = Math.PI * (0.62 + index * 0.125);
  const out = ease(span(at, 450 + index * 35, IMPACT_MS)); const back = ease(span(at, 1500 + index * 60, 2300 + index * 60));
  const to: readonly [number, number] = [FACE.x - 16 + Math.cos(turn) * 62, FACE.y + 8 + Math.sin(turn) * 46];
  return back > 0 ? arc(to, from, back, 26) : arc(from, to, out, 60);
}
/** Rings of an echo, round a place. */
export function paintRings(context: CanvasRenderingContext2D, x: number, y: number, now: number, strength = 1): void {
  for (let ring = 0; ring < 3; ring++) {
    const life = (now / 1600 + ring / 3) % 1; const radius = 8 + life * 60; context.globalAlpha = (1 - life) * 0.75 * strength; context.fillStyle = '#8fd3e8';
    for (let dot = 0; dot < 72; dot++) { const angle = dot / 72 * Math.PI * 2; context.fillRect(Math.round((x + Math.cos(angle) * radius) * FINE_SCALE) / FINE_SCALE, Math.round((y + Math.sin(angle) * radius * 0.7) * FINE_SCALE) / FINE_SCALE, 1.5, 1.5); }
  }
  context.globalAlpha = 1;
}
