import { it } from 'vitest';

/** Searches that show no shorter route exists take minutes, so they run beside the other tests: `npm run test:proofs`, and in CI. */
export const PROOFS = process.env.PROOFS !== undefined;
export function proof(name: string, run: () => void, timeout?: number): void {
  it.skipIf(!PROOFS)(`proof: ${name}`, run, timeout);
}
