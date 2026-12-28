export interface Spot { readonly left: number; readonly top: number; readonly width: number }
export type Step = 'left' | 'right' | 'up' | 'down';

const middle = (spot: Spot): number => spot.left + spot.width / 2;

/** The key to go to next: along the row, or to the closest key of the next row up or down. Stays put at an edge. */
export function nextSpot(spots: readonly Spot[], index: number, step: Step): number {
  const from = spots[index];
  if (!from) return 0;
  if (step === 'left') return Math.max(0, index - 1);
  if (step === 'right') return Math.min(spots.length - 1, index + 1);
  const beyond = spots.filter(spot => step === 'down' ? spot.top > from.top + 1 : spot.top < from.top - 1).map(spot => spot.top);
  if (beyond.length === 0) return index;
  const row = step === 'down' ? Math.min(...beyond) : Math.max(...beyond);
  let best = index;
  let distance = Infinity;
  spots.forEach((spot, at) => {
    const away = Math.abs(middle(spot) - middle(from));
    if (Math.abs(spot.top - row) <= 1 && away < distance) { best = at; distance = away; }
  });
  return best;
}
