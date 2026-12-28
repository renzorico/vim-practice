import type { Mood } from '../story-ui/mood.js';
import { FINE_DETAIL } from './fine/grid.js';
import { FIGURE_HEIGHT, FIGURE_WIDTH, figureArt, figureFrames, PORTRAIT, portraitArt } from './fine/people.js';
import { loose } from './fine/tiles.js';
import { portraitId } from './speakers.js';
import type { PixelRect } from './terrain/art.js';
import { TILE_SIZE } from './palette.js';

const FACELESS: ReadonlySet<string> = new Set(['system', 'sign', 'unwriter']);
interface Picture { readonly art: readonly PixelRect[]; readonly width: number; readonly height: number }
/** A face for whoever has one, else the thing itself as it stands on the field. */
function pictureOf(id: string, mood: Mood): Picture | undefined {
  const face = portraitArt(id, mood);
  if (face) return { art: face, width: PORTRAIT / FINE_DETAIL, height: PORTRAIT / FINE_DETAIL };
  const tile = loose(id)?.rects();
  if (tile) return { art: tile, width: TILE_SIZE, height: TILE_SIZE };
  return figureFrames(id) === 0 ? undefined : { art: figureArt(id, 0), width: FIGURE_WIDTH / FINE_DETAIL, height: FIGURE_HEIGHT / FINE_DETAIL };
}

export function Portrait({ sprite, mood = 'neutral' }: { readonly sprite: string; readonly mood?: Mood }): JSX.Element | null {
  const id = portraitId(sprite);
  const picture = FACELESS.has(id) ? undefined : pictureOf(id, mood);
  if (!picture) return null;
  return <svg width="96" height="96" className="dialogue__portrait" viewBox={`0 0 ${picture.width} ${picture.height}`}
    aria-hidden="true" shapeRendering="crispEdges" style={{ flexShrink: 0 }}>
    {picture.art.map(({ x, y, width, height, color, alpha }) =>
      <rect key={`${x}:${y}`} x={x} y={y} width={width} height={height} fill={`#${color.toString(16).padStart(6, '0')}`} fillOpacity={alpha} />)}
  </svg>;
}
