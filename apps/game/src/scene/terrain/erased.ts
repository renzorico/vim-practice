/** Zero-based buffer coordinates; inclusive columns. Presentation only. */
export const ERASED_ROWS = [{ stage: 'margin', line: 8, from: 1, to: 13 }] as const;
export function erasedColumn(stage: string, line: number, col: number): number | undefined {
  const strip = ERASED_ROWS.find(row => row.stage === stage && row.line === line && col >= row.from && col <= row.to);
  return strip ? col - strip.from : undefined;
}
