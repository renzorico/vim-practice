import type { Position } from '@escape/engine';
import { bufferSize, cameraTarget, stageZoom, viewInsets } from '../../scene/camera.js';
import { TILE_SIZE } from '../../scene/palette.js';

/** Match the field camera, then keep the paper away from the player's drawn cell. */
export function dialogueSide(lines: readonly string[], player: Position,
  view: { readonly width: number; readonly height: number }, stage: { readonly map: readonly string[]; readonly windowHeight?: number | undefined }): 'top' | 'bottom' {
  const zoom = stageZoom(stage, view);
  const camera = cameraTarget(bufferSize(lines), view, player, zoom, 0, undefined, viewInsets(view, stage));
  const screenY = ((player.line + 0.5) * TILE_SIZE - camera.y) * zoom + view.height / 2;
  return screenY >= view.height * 0.55 ? 'top' : 'bottom';
}
