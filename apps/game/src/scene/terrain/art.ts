/** One rectangle of a picture, in field pixels: a tile is 16 of them, and fine art falls on halves. */
export interface PixelRect { readonly x: number; readonly y: number; readonly width: number; readonly height: number; readonly color: number; readonly alpha: number }
