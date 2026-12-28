import type { Legend, WorldState } from '@escape/world';

/** Pad the visual bounding box with unwritten paper; the simulation keeps ragged rows.
 * Index by UTF-16 code unit, matching Engine.Position columns.
 */
export function tileGrid(lines: WorldState['engine']['lines'], legend: Legend): string[][] {
  const sprites = new Map(legend.tiles.map(tile => [tile.char, ['warehouse', 'customs', 'counter'].includes(legend.id) && tile.sprite === 'rope' ? 'cargo-rope' : legend.id === 'counter' && tile.sprite.startsWith('crate-') ? `counter-${tile.sprite}` : legend.id === 'port' && tile.sprite === 'water' ? 'port-water' : legend.id === 'glades' && tile.sprite === 'fern' ? 'fern-fronds' : legend.id === 'wordwood' && tile.sprite === 'ladder' ? 'wood-ladder' : tile.sprite]));
  const width = Math.max(legend.emptyRow === undefined ? 0 : 1, ...lines.map(row => row.length));
  if (legend.id === 'stacks') return lines.map(row => Array.from({ length: width }, (_, col) => stacksSprite(row, col, width, sprites) ?? legend.fallback.sprite));
  if (legend.id === 'reading') return lines.map(row => Array.from({ length: width }, (_, col) => readingSprite(row, col, width, sprites) ?? legend.fallback.sprite));
  if (legend.id === 'port') return lines.map(row => Array.from({ length: width }, (_, col) => jettySprite(row, col, width, sprites) ?? legend.fallback.sprite));
  if (legend.id === 'archive') return lines.map(row => Array.from({ length: width }, (_, col) => archiveSprite(row, col, sprites) ?? legend.fallback.sprite));
  if (legend.id === 'notary') return lines.map(row => Array.from({ length: width }, (_, col) => notarySprite(row, col, sprites) ?? legend.fallback.sprite));
  return lines.map((row, line) => Array.from({ length: width }, (_, col) =>
    row === '' && col === 0 && legend.emptyRow !== undefined ? legend.emptyRow.sprite : col >= row.length ? (legend.id === 'last-page' ? 'page-paper'
      // The stair room's rows are short on purpose: rock in the buffer would give a search something to land by.
      : legend.id === 'labyrinth' ? 'cave-rock' : legend.id === 'glades' ? 'glade-bare' : 'blank')
      : legend.id === 'labyrinth' && sprites.get(row.charAt(col)) === 'rune-lever' ? `rune-lever-${row.charAt(col)}`
      : legend.id === 'gallery' && sprites.get(row.charAt(col)) === 'echo-rune' ? `echo-rune-${row.charAt(col)}`
      : sprites.get(row.charAt(col)) ?? legend.fallback.sprite));
}

/**
 * The Stacks: a shelf keeps its size when books slide left, so the room past a short row is empty shelf, not torn paper.
 * A run of dust is one drift, so one word looks like one thing.
 */
function stacksSprite(row: string, col: number, width: number, sprites: ReadonlyMap<string, string>): string | undefined {
  if (col === 0 || col === width - 1) return row.charAt(col) === '#' ? 'library-wall' : 'shelf-post';
  if (col >= row.length) return 'shelf-empty';
  if (row[col] !== 'd') return sprites.get(row.charAt(col));
  const before = row[col - 1] === 'd'; const after = row[col + 1] === 'd';
  return before && after ? 'library-dust-middle' : before ? 'library-dust-right' : after ? 'library-dust-left' : 'library-dust';
}

/** The Reading Room keeps its shape too: the room past a short row is dark floor, and the last post stays where it was. */
function readingSprite(row: string, col: number, width: number, sprites: ReadonlyMap<string, string>): string | undefined {
  const char = row.charAt(col);
  if (char === '#') return 'reading-wall';
  if (col === width - 1) return 'reading-post';
  if (col >= row.length) return 'reading-bare';
  return char === '|' && col > 0 ? 'reading-floor' : sprites.get(char);
}

/** The Archive: an empty row is a carpet across the room; only its first cell can be stood on, the rest is dark. */
function archiveSprite(row: string, col: number, sprites: ReadonlyMap<string, string>): string | undefined {
  if (col >= row.length) return col === 0 ? 'archive-aisle' : 'aisle-bare';
  return sprites.get(row.charAt(col));
}

const VAULT_WIDTH = 26;
/** The vault keeps its shape: floor past a short row is dark, and the wall closes every row. Clauses may run past it. */
function notarySprite(row: string, col: number, sprites: ReadonlyMap<string, string>): string | undefined {
  const char = row.charAt(col);
  if (col >= VAULT_WIDTH && char === '') return 'blank';
  if (col === VAULT_WIDTH - 1 && char === '') return 'vault-wall';
  if (char === '') return 'vault-bare';
  if (char === 'w' && row.lastIndexOf('<', col) > row.lastIndexOf('>', col)) return 'tag-label';
  if (char === 'k' && row.lastIndexOf('{', col) > row.lastIndexOf('}', col)) return 'seal-ribbon';
  return sprites.get(char);
}

/** The Jetty keeps its planks: the dock past a short row is dark boards, and the end post stays where it was. */
function jettySprite(row: string, col: number, width: number, sprites: ReadonlyMap<string, string>): string | undefined {
  const char = row.charAt(col);
  if (col === width - 1 && char !== '#' && char !== '~') return 'pier-post';
  if (col >= row.length) return 'boards-bare';
  return char === '=' && col > 0 ? 'boards' : sprites.get(char);
}

/** Top, right, bottom, left. A ragged row's missing cells never become land. */
export function blankEdges(lines: readonly string[], line: number, col: number): number {
  return [[line - 1, col], [line, col + 1], [line + 1, col], [line, col - 1]]
    .reduce((mask, position, side) => {
      const row = position[0]; const column = position[1];
      const char = row === undefined || column === undefined ? undefined : lines[row]?.[column];
      return char !== undefined && char !== '\t' ? mask | (1 << side) : mask;
    }, 0);
}
