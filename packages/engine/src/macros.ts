import type { EngineState, Key, RegisterName } from './types.js';

/**
 * Macros, as Vim has them: `q{register}` records the keys typed, `q` ends it, `@{register}` runs them.
 * The keys live in an ordinary register as text, so a macro can be put with `p` and a yanked row can be run.
 */

const MACRO_REGISTER = /^[a-z0-9]$/iu;
const APPENDS = /^[A-Z]$/u;

/** Keys without a letter of their own, as the control character Vim keeps for them in a register. */
const CONTROL: Readonly<Record<Key, string>> = {
  '<Esc>': '\u001b', '<CR>': '\r', '<Tab>': '\t', '<BS>': '\b',
  '<C-a>': '\u0001', '<C-d>': '\u0004', '<C-r>': '\u0012', '<C-u>': '\u0015', '<C-v>': '\u0016', '<C-x>': '\u0018',
};
const KEY_OF = new Map(Object.entries(CONTROL).map(([key, character]) => [character, key]));

export function isMacroRegister(name: string): boolean {
  return MACRO_REGISTER.test(name);
}

/** Keys as register text. A key the register has no character for (an arrow) is left out: the engine ignores it anyway. */
function textOf(keys: readonly Key[]): string {
  return keys.map(key => CONTROL[key] ?? (/^<.+>$/u.test(key) ? '' : key)).join('');
}

/** The keys that register text stands for. A row break stays '\n': it means `<CR>` while typing and `j` elsewhere. */
export function keysOf(text: string): readonly Key[] {
  return [...text].map(character => KEY_OF.get(character) ?? character);
}

/** `q{register}`: from the next key on, what is typed is kept. */
export function startRecording(state: EngineState, register: RegisterName): EngineState {
  return { ...state, recording: { register, keys: [] } };
}

/** The closing `q`: the keys go to their register (a capital adds to it); the unnamed register stays as it was. */
export function stopRecording(state: EngineState): EngineState {
  if (state.recording === null) return state;
  const { register, keys } = state.recording;
  const name = register.toLowerCase();
  const text = textOf(keys);
  const kept = state.registers[name];
  // Added keys go on the last row of copied rows, before the break that ends it.
  const value = !APPENDS.test(register) || kept === undefined ? { text, linewise: false }
    : kept.linewise ? { text: `${kept.text.replace(/\n$/u, '')}${text}\n`, linewise: true }
      : { text: kept.text + text, linewise: false };
  return { ...state, recording: null, registers: { ...state.registers, [name]: value } };
}
