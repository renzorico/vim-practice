import type { EngineState } from '@escape/engine';

/** One thing to do in a text stage: what, how, and whether it is still to be done. */
export interface ScriptTask {
  readonly task: string;
  /** Where to stand, then which keys. Text to type is in curly quotes. */
  readonly how: string;
  /** True when every key it needs was used before: the player is asked to find the way, and `:hint` tells it. */
  readonly alone?: true;
  readonly unfinished: (text: string) => boolean;
}

const lacks = (...wanted: readonly string[]) => (text: string): boolean => wanted.some(part => !text.includes(part));
const has = (part: string | RegExp) => (text: string): boolean => typeof part === 'string' ? text.includes(part) : part.test(text);
const count = (text: string, part: string): number => text.split(part).length - 1;

/**
 * In the order the rows ask for them. Where typing finishes a task, it waits for the new words, so its
 * instructions stay until they are there.
 */
const TASKS: Readonly<Record<string, readonly ScriptTask[]>> = {
  'log.book': [
    { task: 'Night 2: it was still lit', unfinished: lacks('Night 2: still lit'),
      how: 'Go to the start of lit. `i` types before it: type “still ” with a space, then `Esc`.' },
    { task: 'Night 3: there was no light', unfinished: lacks('Night 3: no light'),
      how: 'Go to the start of light. Press `i`, type “no ” with a space, then `Esc`.' },
    { task: 'Night 4: finish the row', unfinished: lacks('Night 4: no light'),
      how: 'Anywhere on the row, `A` types at its end: type “ light” with a space first, then `Esc`.' },
    { task: 'Night 5: sign it', unfinished: lacks('Night 5: lit by Tilde'),
      how: 'Go down a row. Press `A`, type “ lit by Tilde” with a space first, then `Esc`.' },
  ],
  'ledger.book': [
    { task: 'Title the ledger', unfinished: lacks("THE MASON'S LEDGER, SETTLED"),
      how: 'On the title row, `i` types before the cursor: type “THE ” with a space, then `Esc`. `A` types at the end of the row: type “, SETTLED”, then `Esc`.' },
    { task: 'Strike the wall rows', unfinished: has(/^wall *$/m),
      how: 'Go to a row that says wall. Press `dd`: the row is gone. On the other two, `.` does it again.' },
    { task: "Fix Kit's name", unfinished: lacks('Kit '), how: 'Cursor on the K of Kt. `a` types after it: type “i”, then `Esc`.' },
    { task: 'Mark everyone paid', unfinished: has('unpaid'),
      how: 'Cursor on the u of unpaid. Press `2x`: un is gone. Then `j` to the next row and `.` to repeat.' },
    { task: "Fix Bram's name", alone: true, unfinished: lacks('Bram'), how: 'Cursor on the e of Brem. Press `r`, then `a`.' },
    { task: "Cut Mira's note", unfinished: has('owed'),
      how: "On Mira's row, cursor on the first space after paid. Press `D`: the rest of the row is gone." },
    { task: 'Add a door row', unfinished: text => !/^door$/m.test(text),
      how: 'Go to the last row. Press `o`: a new row opens below it. Type “door”, then press `Esc`.' },
  ],
  'manifest.book': [
    { task: 'Title: an o too many', unfinished: has('Wordwoood'),
      how: 'From the start of row 1, `fo` jumps to an o and `;` to the next. On an o of Wordwoood, press `x`.' },
    { task: 'Add the twins', unfinished: lacks(', Shut, Ope)'),
      how: 'In row 2, `$` jumps to the last character, the ). Press `i`, type “, Shut, Ope”, then press `Esc`.' },
    { task: 'Four coils of rope', alone: true, unfinished: lacks('4 coils'), how: 'From the start of the rope row, `f2` jumps to the 2. Press `r`, then `4`.' },
    { task: 'Strike the ink', alone: true, unfinished: has(/^ink/m), how: 'Anywhere on the ink row, press `dd`.' },
    { task: 'Sail on three', unfinished: lacks(', on three.'),
      how: 'On the Sails row, `$` jumps to the full stop. Press `i`, type “, on three”, then press `Esc`.' },
    { task: 'Checked today', unfinished: lacks('Last checked: today.'),
      how: 'From the start of the last row, `f:` jumps to the colon. `l`, then `D` cuts the rest. Press `a`, type “ today.” with a space first, then `Esc`.' },
  ],
  'harbour.book': [
    { task: 'Name the keeper', unfinished: lacks('Keeper: Ream,'),
      how: 'On the Keeper row, cursor on the t of the. `ct,` cuts up to the comma. Type “Ream”, then press `Esc`.' },
    { task: 'The order goes first', unfinished: text => !text.startsWith('Order'),
      how: '`G` jumps to the last row, `dd` cuts it, `gg` jumps to the top, `P` puts it above.' },
    { task: 'Oil before rope', alone: true, unfinished: text => !/^oil \.[^]*^rope \./m.test(text),
      how: 'On the rope row, `dd` cuts it and `p` puts it below the next one.' },
    { task: 'Mark the crates real', unfinished: text => count(text, 'real') < 3,
      how: 'Cursor on the c of copied. `cw`, type “real”, then `Esc`. On the next copied, `.` does it again.' },
    { task: 'Expect the ferry', unfinished: lacks('Expected: the ferry, today'),
      how: 'On the Expected row, cursor on the n of none. `C` cuts to the end. Type “the ferry, today”, then `Esc`.' },
    { task: 'Expect the rope boat', unfinished: lacks('Expected: the rope boat, today'),
      how: '`yyp` copies that row below. On the f of ferry, `ct,`, type “rope boat”, then `Esc`.' },
    { task: 'Sign it', alone: true, unfinished: lacks('Signed: Tilde, for Ream'),
      how: 'On the last row, cursor on the n of nobody. `C`, type “Tilde, for Ream”, then `Esc`.' },
  ],
  'contract.book': [
    { task: 'First party', unfinished: text => !/Parties: "the Librarians"/.test(text),
      how: 'From the start of row 3, `ci"` changes what is inside the first quotes. Type “the Librarians”, then `Esc`.' },
    { task: 'Three seals', unfinished: text => count(text, 'Seal: "the Librarians"') < 3,
      how: 'From the start of a Seal row, `ci"`, type “the Librarians”, then `Esc`. On the next row, `.` repeats it.' },
    { task: 'Second party', alone: true, unfinished: lacks('"the Readers"'),
      how: 'On row 3, `$` jumps to the last quote. `ci"`, type “the Readers”, then `Esc`.' },
    { task: 'Free clause 1', alone: true, unfinished: lacks('(unless they want to)'),
      how: 'From the start of row 5, `f(` jumps to the outer bracket. `ci(`, type “unless they want to”, then `Esc`.' },
    { task: 'Unbind the vault', unfinished: has('"always"'),
      how: 'From the start of the Clause 2 row, `da"` cuts "always", its quotes and one space.' },
    { task: 'Open the vault', alone: true, unfinished: lacks('[until the Scribe returns]'),
      how: 'From the start of the Clause 2 row, `f[` jumps to the bracket. `ci[`, type “until the Scribe returns”, then `Esc`.' },
    { task: 'Strike clause 3', alone: true, unfinished: has(/Clause 3|a single page/),
      how: 'Anywhere on Clause 3, `dap` cuts all of it and its empty row.' },
    { task: 'Sign it', unfinished: lacks('<name>Tilde</name>'),
      how: 'Cursor on the < of <name>. `cit` changes what is between the tags. Type “Tilde”, then `Esc`.' },
    { task: 'Name the guardian', unfinished: text => /Notes:|Nothing guards/.test(text) || !text.includes('Guardian of the caves: the Minotaur.'),
      how: 'On the Notes row, `cip` changes both rows. Type “Guardian of the caves: the Minotaur.”, then `Esc`.' },
  ],
  'study.book': [
    { task: 'Mark every entry found', unfinished: text => has('shelf')(text) || count(text, '| found') < 8,
      how: 'Cursor on the s of the first shelf. `Ctrl-v`, `7j`, `$`, then `c`: type “found”, and `Esc`. Shelf and lost go together.' },
    { task: 'Star every entry', unfinished: text => count(text, '* ') < 8,
      how: 'At the start of the ink row: `Ctrl-v`, `7j`, then `I`, type “* ” (star, space), and `Esc`.' },
    { task: 'Strike the draft', unfinished: has(/^draft:/m),
      how: 'On the draft row, `V` selects the whole row. `d` cuts it.' },
    { task: 'Mend the final line', unfinished: lacks('final: the Last Page'),
      how: 'Cursor on the L of Lost. `v` starts a selection, `j` stretches it to the row below, `d` cuts it: the two rows become one.' },
  ],
  'program.book': [
    { task: 'Say page, not doc', unfinished: has('doc'),
      how: 'Type `:%s/doc/page/g`, then `Enter`. Every doc in the file is a page now.' },
    { task: 'Move the function in', unfinished: text => /^(const words|const found|show|log)/m.test(text),
      how: 'Four rows stand between { and }. On the first, const words, `>3j` moves it and three more rows in.' },
    { task: 'Name it LIMIT', unfinished: lacks('const LIMIT'),
      how: 'Row 9 says LIMIT, and to a program limit is another word. Anywhere on limit, `gUiw` turns it to capitals.' },
    { task: 'A hundred pages', unfinished: lacks('= 100;'),
      how: 'Stand on 99 or before it, hold Ctrl and press a: `Ctrl-a` adds one to the number.' },
    { task: 'One list, one row', unfinished: lacks('"map", "key"'),
      how: 'The list is cut in two. On the names row, `J` joins the next row to it.' },
  ],
  'roll.book': [
    { task: 'Record one row', unfinished: lacks('"ink": 12,'),
      how: 'On the ink row, `qa` starts recording. `I` “"” `Esc` opens the quote, `ea` “":” `Esc` closes it, `A` “,” `Esc` ends the row. Then `j` goes down and `q` stops.' },
    { task: 'Repeat it on the rest', unfinished: text => (text.match(/^"\w+": \d+,$/gm) ?? []).length < 8,
      how: 'On the map row, `@a` presses all of that again. Look, then finish the other six rows with `6@a`.' },
  ],
};

export interface TaskView extends Pick<ScriptTask, 'task' | 'how' | 'alone'> { readonly done: boolean }

/** Every page ends the same way: nothing is kept until it is written. */
const SAVE = { task: 'Save it', how: 'Type `:w`, then press `Enter`.' } as const;

/** The tasks of a script, each done or not for this buffer. */
export function tasksFor(scriptId: string, buffer: Pick<EngineState, 'lines' | 'saved' | 'modified'>): readonly TaskView[] {
  const text = buffer.lines.join('\n');
  const saved = buffer.saved && !buffer.modified;
  return [...(TASKS[scriptId] ?? []).map(({ task, how, alone, unfinished }) => ({ task, how, ...(alone ? { alone } : {}), done: !unfinished(text) })), { ...SAVE, done: saved }];
}
