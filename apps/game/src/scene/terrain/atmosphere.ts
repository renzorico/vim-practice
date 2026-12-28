export function mapContains(rows: readonly string[], line: number, col: number, emptyRow = false): boolean {
  const row = rows[line];
  return row !== undefined && col >= 0 && col < Math.max(emptyRow ? 1 : 0, row.length);
}
export function glowStrength(elapsed: number, reducedMotion: boolean): number {
  return reducedMotion ? 1 : 1 + 0.04 * Math.sin(elapsed * Math.PI / 1000);
}
export const GLOW_SPRITES = new Set(['lamp-lit', 'lamp', 'glade-lamp-lit', 'save-stone', 'crystal-lit', 'window']);
export function mapExtent(authored: readonly string[], live: readonly string[], emptyRow = false): readonly string[] {
  return Array.from({ length: Math.max(authored.length, live.length) }, (_, line) =>
    ' '.repeat(Math.max(emptyRow ? 1 : 0, authored[line]?.length ?? 0, live[line]?.length ?? 0)));
}

/** Rooms that close up when rows go: the walls follow the last row, and nothing is left of the rows below it. */
const CLOSING_ROOMS: ReadonlySet<string> = new Set(['archive', 'shaft', 'labyrinth']);
export function roomExtent(stage: string, authored: readonly string[], live: readonly string[], emptyRow = false): readonly string[] {
  if (!CLOSING_ROOMS.has(stage)) return mapExtent(authored, live, emptyRow);
  const width = Math.max(0, ...live.map(row => row.length));
  return live.map(() => ' '.repeat(width));
}
