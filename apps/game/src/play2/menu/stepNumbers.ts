export const STEP_NUMBERS_KEY = 'unsaved.steps.v1';
type StepStorage = Pick<Storage, 'getItem' | 'setItem'>;
const browserStorage = (): StepStorage => window.localStorage;

/** Whether the numbers beside the map are shown. They are, until the player turns them off. */
export function readStepNumbers(storage: () => StepStorage = browserStorage): boolean {
  try { return storage().getItem(STEP_NUMBERS_KEY) !== 'off'; }
  catch { return true; }
}
export function saveStepNumbers(shown: boolean, storage: () => StepStorage = browserStorage): void {
  try { storage().setItem(STEP_NUMBERS_KEY, shown ? 'on' : 'off'); }
  catch { /* The choice still holds for this sitting when storage is blocked. */ }
}
