import Phaser from 'phaser';
import type { PixelRect } from '../terrain/art.js';
import { FINE_DETAIL } from './grid.js';

/**
 * A texture at fine detail that every image still measures in field pixels: a 32-pixel tile covers 16.
 * The size and the origin belong to the texture's frame, so no image using it needs a scale of its own.
 */
export function bakeFine(scene: Phaser.Scene, key: string, pixels: () => readonly PixelRect[], width: number, height: number, originY?: number): string {
  if (scene.textures.exists(key)) return key;
  const graphics = scene.make.graphics({ x: 0, y: 0 });
  for (const { x, y, width: across, height: down, color, alpha } of pixels()) {
    graphics.fillStyle(color, alpha).fillRect(x * FINE_DETAIL, y * FINE_DETAIL, across * FINE_DETAIL, down * FINE_DETAIL);
  }
  graphics.generateTexture(key, width * FINE_DETAIL, height * FINE_DETAIL);
  graphics.destroy();
  const frame = scene.textures.get(key).get();
  // Without WebGL the frame's cut is also what is read from the image; there the resolution makes up the difference.
  if (scene.game.renderer.type === Phaser.CANVAS) frame.source.resolution = FINE_DETAIL;
  else { frame.cutWidth = width; frame.cutHeight = height; }
  frame.width = width; frame.height = height;
  frame.halfWidth = width / 2; frame.halfHeight = height / 2;
  frame.centerX = width / 2; frame.centerY = height / 2;
  Object.assign((frame as unknown as { data: { sourceSize: { w: number; h: number } } }).data.sourceSize, { w: width, h: height });
  if (originY !== undefined) { frame.customPivot = true; frame.pivotX = 0.5; frame.pivotY = originY; }
  return key;
}
