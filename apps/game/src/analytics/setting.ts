export const COUNTING_KEY = 'unsaved.counts.v1';
type SettingStorage = Pick<Storage, 'getItem' | 'setItem'>;
type BrowserWish = { readonly doNotTrack?: string | null; readonly globalPrivacyControl?: boolean };
const browserStorage = (): SettingStorage => window.localStorage;

/** Whether this browser may be counted. The player's own choice wins; without one, a browser that asks not to be tracked is left alone. */
export function readCounting(storage: () => SettingStorage = browserStorage, browser: BrowserWish = navigator): boolean {
  let choice: string | null = null;
  try { choice = storage().getItem(COUNTING_KEY); } catch { /* A blocked storage holds no choice. */ }
  if (choice !== null) return choice === 'on';
  return browser.doNotTrack !== '1' && browser.globalPrivacyControl !== true;
}

export function saveCounting(on: boolean, storage: () => SettingStorage = browserStorage): void {
  try { storage().setItem(COUNTING_KEY, on ? 'on' : 'off'); }
  catch { /* The choice still holds for this visit when storage is blocked. */ }
}
