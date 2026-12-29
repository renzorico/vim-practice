import type { Position } from '@escape/engine';

/** What a task asks for: a cell to reach with one of the keys it teaches, a command to use, a word to have copied, or a part of the text to finish. */
type Goal =
  | { readonly type: 'reach'; readonly line: number; readonly text: string; readonly at?: 'start' | 'end'; readonly occurrence?: number; readonly by: readonly string[] }
  | { readonly type: 'use'; readonly command: string }
  | { readonly type: 'hold'; readonly register: string; readonly text: string }
  | { readonly type: 'edit'; readonly unfinished: (text: string) => boolean };

export interface DraftTask {
  readonly task: string;
  readonly how: string;
  readonly goal: Goal;
  /** Where to stand for it: this text in this row, outlined while the task is the current one. */
  readonly stand?: { readonly line: number; readonly text: string; readonly occurrence?: number };
  /** The keys that do it from where the last task ended; the tests follow them. */
  readonly keys: string;
}
/** A written exercise: the keys of one stage, on real text. */
export interface Draft {
  readonly stage: string;
  /** Keys that no stage teaches: this page does. */
  readonly adds?: readonly string[];
  readonly title: string;
  /** The file it is, as an editor would name it. */
  readonly file: string;
  /** When somebody at work reaches for these keys. */
  readonly why: string;
  readonly lines: readonly string[];
  readonly cursor: Position;
  /** The text to end with, when the tasks change it. */
  readonly target?: readonly string[];
  readonly tasks: readonly DraftTask[];
}

const start: Position = { line: 0, col: 0 };
const reach = (task: string, how: string, keys: string, line: number, text: string, by: readonly string[],
  more: { readonly at?: 'start' | 'end'; readonly occurrence?: number } = {}): DraftTask =>
  ({ task, how, keys, goal: { type: 'reach', line, text, by, ...more } });
type Stand = readonly [line: number, text: string, occurrence?: number];
const standAt = (stand: Stand | undefined) => stand ? { stand: { line: stand[0], text: stand[1], ...(stand[2] ? { occurrence: stand[2] } : {}) } } : {};
const use = (task: string, how: string, keys: string, command: string, stand?: Stand): DraftTask => ({ task, how, keys, goal: { type: 'use', command }, ...standAt(stand) });
const hold = (task: string, how: string, keys: string, register: string, text: string, stand?: Stand): DraftTask =>
  ({ task, how, keys, goal: { type: 'hold', register, text }, ...standAt(stand) });
const edit = (task: string, how: string, keys: string, unfinished: (text: string) => boolean, stand?: Stand): DraftTask =>
  ({ task, how, keys, goal: { type: 'edit', unfinished }, ...standAt(stand) });
const has = (part: string | RegExp) => (text: string): boolean => typeof part === 'string' ? text.includes(part) : part.test(text);
const lacks = (part: string | RegExp) => (text: string): boolean => !has(part)(text);

export const DRAFTS: readonly Draft[] = [
  {
    stage: 'margin', title: 'The week', file: 'todo.txt', cursor: start,
    why: 'Your hands stay on the letters: no mouse, no arrow keys.',
    lines: ['Monday', 'call the bank', 'send the invoice to Ana', 'buy coffee and bread', 'book the train', 'Friday'],
    tasks: [
      reach('Find the invoice', 'Two rows down: `2j`. Then 9 to the right: `9l`.', '2j9l', 2, 'invoice', ['j', 'l']),
      reach('Find the coffee', 'One row down, then 5 to the left: `j`, `5h`.', 'j5h', 3, 'coffee', ['j', 'h']),
      reach('Find Friday', 'Down to the last row, then left: `2j`, `4h`.', '2j4h', 5, 'Friday', ['j', 'h']),
    ],
  },
  {
    stage: 'lowlands', title: 'A note about Thursday', file: 'mail.txt', cursor: start,
    why: 'You read a sentence in words, so you cross it in words.',
    lines: ['Hi Ana, the meeting moves to Thursday at ten.', 'Can you tell Tom? He has no phone this week.', 'See you there.'],
    tasks: [
      reach('Is it Thursday?', '`w` jumps to the next word. A comma counts as one, so `7w` lands on Thursday.', '7w', 0, 'Thursday', ['w']),
      reach('End of the row', '`$` jumps to the end of the row.', '$', 0, 'ten.', ['$'], { at: 'end' }),
      reach('Back to at', '`b` jumps back to the start of a word. Press it twice.', 'bb', 0, 'at ten', ['b']),
      reach('The end of phone', '`j`, then `bb` back to phone. `e` jumps to its last letter.', 'jbbe', 1, 'phone', ['e'], { at: 'end' }),
    ],
  },
  {
    stage: 'lighthouse', title: 'Two rows of a program', file: 'backup.py', cursor: start, adds: ['^', 'W', 'B', 'E'],
    why: 'Paths and code are full of dots and dashes. Capital W steps over them.',
    lines: ['copy /home/ana/notes-2026.txt to the safe', '    save(path, "ana", 3) or stop'],
    tasks: [
      reach('Over the path', '`w` stops at every slash. `W` sees only spaces: press it twice, and you are on to.', 'WW', 0, 'to the', ['W']),
      reach('Back to its start', '`B` is the same, backwards.', 'B', 0, '/home', ['B']),
      reach('The end of the path', '`E` jumps to the last letter before a space.', 'E', 0, '/home/ana/notes-2026.txt', ['E'], { at: 'end' }),
      reach('The first letter', '`j`, and then `^` jumps to the first letter of the row. `0` would stop at the edge.', 'j^', 1, 'save', ['^']),
    ],
  },
  {
    stage: 'log', title: 'How to leave Vim', file: 'commit.txt', cursor: start, adds: [':q', ':q!', ':wq'],
    why: 'One day Git opens Vim for you. Half the world got stuck right here.',
    lines: ['', '# Say what you changed.'],
    target: ['Mend the lamp', '# Say what you changed.'],
    tasks: [
      use('Leave, and keep nothing', 'Type `:q!`, then `Enter`. You are out, and the file is as it was.', ':q!<CR>', ':q!'),
      edit('Git opens it again', 'This time write: `i`, type “Mend the lamp”, then `Esc`.', 'iMend the lamp<Esc>', lacks('Mend the lamp'), [0, '']),
      use('Save and leave', '`:wq`, then `Enter`: w writes, q quits. You are out, and it is kept.', ':wq<CR>', ':wq'),
    ],
  },
  {
    stage: 'quarry-road', title: 'Three typos', file: 'message.txt', cursor: start,
    why: 'Typos are the first thing everybody fixes in Vim.',
    lines: ['The meeeting is at ten.', 'Bring the new contracc.', 'Room 3, second floorrrr.'],
    target: ['The meeting is at ten.', 'Bring the new contract.', 'Room 3, second floor.'],
    tasks: [
      edit('One e too many', 'In row 1, cursor on an e of meeeting. `x` cuts the letter under the cursor.', 'wlx', has('meeeting'), [0, 'eee']),
      edit('One wrong letter', 'In row 2, cursor on the last c of contracc: `$`, then `h`. `r` then `t` writes over it.', 'j$hrt', has('contracc'), [1, 'c.']),
      edit('A key that stuck', 'In row 3, cursor on the first r of floorrrr. `3x` cuts three letters.', 'j$4h3x', has('floorrrr'), [2, 'rrrr']),
    ],
  },
  {
    stage: 'cut', title: 'Test prints left behind', file: 'invoice.py', cursor: start,
    why: 'Test prints go in one by one while you look for a mistake. This is how they come out.',
    lines: ['total = add(prices)', 'print("HERE", total)', 'print("why is this zero")', 'tax = total / 5', 'print("tax", tax)', 'save(total + tax)'],
    target: ['total = add(prices)', 'tax = total / 5', 'save(total + tax)'],
    tasks: [
      use('Cut a print', 'Cursor on a row that starts with print. `dd` cuts the whole row.', 'jdd', 'dd', [1, 'print']),
      use('Take it back', '`u` undoes the last change: the row is back.', 'u', 'u'),
      use('Cut it again', '`Ctrl-r` redoes what `u` took back.', '<C-r>', '<C-r>'),
      edit('Cut the other two', '`dd` on each print that is left.', 'ddjdd', has('print(')),
    ],
  },
  {
    stage: 'shaft', title: 'Settings to switch on', file: 'server.conf', cursor: start,
    why: 'A # in front switches a setting off. Take one away, and let . do the rest.',
    lines: ['# host = localhost', '# port = 8080', '# workers = 4', '# debug = true'],
    target: ['host = localhost', 'port = 8080', 'workers = 4', 'debug = true'],
    tasks: [
      edit('Switch on the host', 'At the start of row 1, `2x` cuts the # and the space after it.', '2x', has(/^# host/m), [0, '#']),
      use('The port too', '`j`, then `.` does the same change again.', 'j.', '.', [1, '#']),
      edit('And the rest', '`j` and `.` on each row that is left.', 'j.j.', has('# ')),
    ],
  },
  {
    stage: 'canopy', title: 'An address and a call', file: 'links.py', cursor: start, adds: ['F', 'T'],
    why: 'You see the character you want. Name it, and you are on it.',
    lines: ['https://shop.example.com/books/maps/old.html', 'save(name, price, currency)'],
    tasks: [
      reach('To the page name', '`f/` jumps to the first slash. `4;` does it four times more: the last slash.', 'f/4;', 0, '/old', [';']),
      reach('Back one folder', '`,` does the last jump the other way.', ',', 0, '/maps', [',']),
      reach('To the ending', '`f.` jumps to the next dot, before html.', 'f.', 0, '.html', ['f']),
      reach('End of the name', 'Start of row 2, then `t,` stops just before the first comma.', 'j0t,', 1, 'name', ['t'], { at: 'end' }),
      reach('End of the price', '`;` goes on to just before the next comma.', ';', 1, 'price', [';'], { at: 'end' }),
      reach('Back to the bracket', '`F` is `f` to the left: `F(` jumps back to the bracket.', 'F(', 1, '(', ['F']),
    ],
  },
  {
    stage: 'glades', title: 'How to run the project', file: 'README.md', cursor: start,
    why: 'Long files come in blocks: chapters, settings, functions. You jump from block to block.',
    lines: ['Set up the project', 'Install it, then start it.', '', 'Run the tests', 'Use npm test before you push.', '', 'Ask for help', 'Write to ana@example.com.', '', 'Licence: MIT'],
    tasks: [
      reach('Past the set-up', '`}` jumps down to the next empty row.', '}', 2, '', ['}']),
      reach('Past the tests', '`}` again.', '}', 5, '', ['}']),
      reach('Which licence?', '`G` jumps to the last row.', 'G', 9, 'Licence', ['G']),
      reach('Up one block', '`{` jumps up to the empty row above.', '{', 8, '', ['{']),
      reach('To the top', '`gg` jumps to the first row.', 'gg', 0, 'Set', ['gg']),
    ],
  },
  {
    stage: 'gates', title: 'Which bracket closes this?', file: 'order.js', cursor: start,
    why: 'Code that will not run often misses one bracket. This key shows which one.',
    lines: ['total = round(add(prices), 2);', 'if (paid && (left === 0)) {', '  close(order);', '}'],
    tasks: [
      reach('Where round ends', '`f(` jumps to the first bracket. `%` jumps to the one that closes it.', 'f(%', 0, ', 2)', ['%'], { at: 'end' }),
      reach('And back', '`%` again: back to where it opens.', '%', 0, '(', ['%']),
      reach('Where add ends', '`f(` to the bracket after add, then `%`.', 'f(%', 0, 'prices)', ['%'], { at: 'end' }),
      reach('Where the if ends', '`j`, then `$` to the {. `%` finds its } two rows down.', 'j$%', 3, '}', ['%']),
    ],
  },
  {
    stage: 'jetty', title: 'Say it in fewer words', file: 'invitation.txt', cursor: start,
    why: 'Most editing is cutting words, not adding them.',
    lines: ['We would really like to invite you.', 'The price is 40 euros euros per night.', 'Reply by Friday, or call us, or write.'],
    target: ['We would like to invite you.', 'The price is 40 euros per night.', 'Reply by Friday.'],
    tasks: [
      edit('A word it can lose', 'Cursor on really. `dw` cuts from there to the next word.', 'wwdw', has('really'), [0, 'really']),
      edit('A word said twice', 'Cursor on the p of per. `db` cuts back to the start of the word before.', 'j06wdb', has('euros euros'), [1, 'per']),
      edit('A tail that goes on', 'Cursor on the first comma. `dt.` cuts up to the full stop.', 'j0f,dt.', has('or call'), [2, ',']),
    ],
  },
  {
    stage: 'warehouse', title: 'One address, three places', file: 'servers.yml', cursor: start,
    why: 'An address typed three times is wrong once. Copy it.',
    lines: ['server: shop.example.com', 'backup: ', 'test: '],
    target: ['server: shop.example.com', 'backup: shop.example.com', 'test: shop.example.com'],
    tasks: [
      hold('Copy the address', 'Cursor on the s of shop: `ww`. `y$` copies from there to the end of the row.', 'wwy$', '"', 'shop.example.com', [0, 'shop']),
      edit('The backup', 'End of row 2: `j`, `$`. `p` puts the copy after the cursor.', 'j$p', lacks('backup: shop')),
      edit('The test server', 'End of row 3, and `p` again.', 'j$p', lacks('test: shop')),
    ],
  },
  {
    stage: 'customs', title: 'A booking to finish', file: 'booking.txt', cursor: start,
    why: 'Two things to carry at once: give each one a letter.',
    lines: ['Guest: Okafor', 'Room: twelve', 'Bill to: ', 'Key for room: '],
    target: ['Guest: Okafor', 'Room: twelve', 'Bill to: Okafor', 'Key for room: twelve'],
    tasks: [
      hold('The guest in place a', 'Cursor on Okafor. `"ayw` copies the name into place a.', '$b"ayw', 'a', 'Okafor', [0, 'Okafor']),
      hold('The room in place b', 'Cursor on twelve. `"byw` copies it into place b.', 'j$b"byw', 'b', 'twelve', [1, 'twelve']),
      edit('The key, from b', 'At the end of the last row (`$`), `"bp` puts what is in place b.', '2j$"bp', lacks('Key for room: twelve')),
      edit('The bill, from a', 'At the end of Bill to, `"ap`: place a still holds Okafor.', 'k$"ap', lacks('Bill to: Okafor')),
    ],
  },
  {
    stage: 'counter', title: 'A menu for tonight', file: 'menu.md', cursor: { line: 1, col: 0 }, adds: ['O'],
    why: 'A count works on a put too: one dash becomes a whole line.',
    lines: ['Tonight', '-', 'Soup of the day', 'Fish with rice'],
    target: ['The Harbour Inn', 'Tonight', '-------', 'Soup of the day', 'Fish with rice'],
    tasks: [
      hold('Copy the dash', 'On the dash, `yl` copies one character.', 'yl', '"', '-', [1, '-']),
      edit('Draw the line', '`6p` puts it six times.', '6p', lacks('-------')),
      edit('A name on top', '`gg`, then `O` opens a row above. Type “The Harbour Inn”, then `Esc`.', 'ggOThe Harbour Inn<Esc>', lacks('The Harbour Inn'), [0, 'Tonight']),
    ],
  },
  {
    stage: 'stacks', title: 'A name with a letter missing', file: 'welcome.js', cursor: { line: 0, col: 5 },
    why: 'Rename from the middle of a word. No need to walk to its start first.',
    lines: ['let usr = await findUser(id);', '// really old: check it again', 'send(usr);', 'log(usr);'],
    target: ['let user = await findUser(id);', '// old: check it again', 'send(user);', 'log(user);'],
    tasks: [
      edit('Name it user', 'Anywhere on usr, `ciw` changes the whole word. Type “user”, then `Esc`.', 'ciwuser<Esc>', has('let usr'), [0, 'sr =']),
      edit('In send too', 'Anywhere on usr in row 3, `.` does the same change.', '2j.', has('send(usr'), [2, 'usr']),
      edit('And in log', 'Anywhere on usr in the last row, `.` again.', 'j3h.', has('log(usr'), [3, 'usr']),
      edit('A word less', 'Anywhere on really, `daw` cuts the word and its space.', '2k0wdaw', has('really'), [1, 'really']),
    ],
  },
  {
    stage: 'reading', title: 'What the brackets hold', file: 'app.txt', cursor: start,
    why: 'Give a call something else, and leave its brackets alone.',
    lines: ['print("total", total)', 'if (user.isOld()) greet();', 'class Page(BasePage):'],
    target: ['print(report)', 'if (user.isNew) greet();', 'class Page:'],
    tasks: [
      edit('Print the report', 'Anywhere between ( and ), `ci(` changes all of it. Type “report”, then `Esc`.', 'f(lci(report<Esc>', has('"total"'), [0, '"total']),
      edit('Greet new users', 'On user, `ci(` takes the outer pair, with the small pair in it. Type “user.isNew”, then `Esc`.', 'j0f(lci(user.isNew<Esc>', has('isOld'), [1, 'user']),
      edit('No parent class', 'On BasePage, `da(` cuts the brackets as well.', 'j0f(lda(', has('BasePage'), [2, 'BasePage']),
    ],
  },
  {
    stage: 'archive', title: 'A guide in the wrong order', file: 'guests.md', cursor: start,
    why: 'Move a chapter of a text, or a function of a program, in one piece.',
    lines: ['Paying', 'Pay by card or at the desk.', '', 'Welcome', 'We open at nine.', '', 'Leaving', 'This part is out of date.'],
    target: ['Welcome', 'We open at nine.', '', 'Paying', 'Pay by card or at the desk.', ''],
    tasks: [
      edit('Cut Paying', 'Anywhere in the first part, `dap` cuts it with its empty row.', 'dap', text => text.startsWith('Paying')),
      edit('Put it after Welcome', '`}` jumps to the empty row below. `p` puts the part after it.', '}p', lacks(/^Welcome\nWe open at nine\.\n\nPaying/)),
      edit('Leaving is out of date', '`G` jumps to the last row. `dip` cuts that part.', 'Gdip', has('Leaving')),
    ],
  },
  {
    stage: 'notary', title: 'A page to set up', file: 'page.txt', cursor: start,
    why: 'Settings are brackets and web pages are tags. Change what they hold.',
    lines: ['tags = ["draft", "old"]', '<title>Untitled page</title>', 'options = { debug: true }'],
    target: ['tags = ["maps"]', '<title>Harbour Books</title>', 'options = {}'],
    tasks: [
      edit('Tag it maps', 'Anywhere inside [ ], `ci[`. Type “"maps"” with its quotes, then `Esc`.', 'f[lci["maps"<Esc>', has('draft'), [0, '"draft']),
      edit('Give it a title', 'Anywhere on Untitled page, `cit`. Type “Harbour Books”, then `Esc`.', 'j0f>lcitHarbour Books<Esc>', has('Untitled'), [1, 'Untitled']),
      edit('No options', 'Anywhere inside { }, `di{` empties it.', 'j0f{ldi{', has('debug'), [2, 'debug']),
    ],
  },
  {
    stage: 'mouth', title: 'What went wrong at night', file: 'server.log', cursor: start,
    why: 'A log has thousands of rows. Nobody scrolls through it: they search for error.',
    lines: ['08:01 server started', '08:02 user ana signed in', '08:05 error: disk is full', '08:06 user tom signed in', '08:09 error: cannot save order', '08:10 server stopped'],
    tasks: [
      reach('The first error', 'Press `/`, type “error”, then `Enter`.', '/error<CR>', 2, 'error', ['/']),
      reach('The next error', '`n` jumps to the next match.', 'n', 4, 'error', ['n']),
      reach('Who was there?', 'Press `?`, type “user”, then `Enter`: the nearest one above.', '?user<CR>', 3, 'user', ['?']),
      reach('And before that', '`n` keeps going the same way: up.', 'n', 1, 'user', ['n']),
      reach('Back to tom', '`N` goes the other way.', 'N', 3, 'user', ['N']),
    ],
  },
  {
    stage: 'gallery', title: 'Rename it everywhere', file: 'pay.js', cursor: { line: 0, col: 6 },
    why: 'Where else is this name used? And then: change it there too.',
    lines: ['const rate = readRate(city);', 'const tax = total / 100;', 'pay(total, rate);', 'log(rate, "used today");'],
    target: ['const fee = readRate(city);', 'const tax = total / 100;', 'pay(total, fee);', 'log(fee, "used today");'],
    tasks: [
      reach('Where is it used?', 'On rate, `*` jumps to the same word further down. It skips readRate.', '*', 2, 'rate', ['*']),
      reach('Back to its start', '`#` jumps to the same word further up.', '#', 0, 'rate', ['#']),
      edit('Name it fee', '`ciw`, type “fee”, then `Esc`.', 'ciwfee<Esc>', has('const rate'), [0, 'rate']),
      edit('Everywhere', '`n` goes to the next rate, `.` changes it. Twice.', 'n.n.', has(/\brate\b/)),
    ],
  },
  {
    stage: 'marked', title: 'Something is missing at the top', file: 'report.py', cursor: { line: 4, col: 8 },
    why: 'In the middle of one thing you must fix another. Mark your place, go, and come back.',
    lines: ['import csv', '', 'rows = csv.reader(source)', 'total = add(rows)', 'today = date.today()', 'save(total, today)'],
    target: ['import csv', 'import date', '', 'rows = csv.reader(source)', 'total = add(rows)', 'today = date.today()', 'save(total, today)'],
    tasks: [
      use('Mark your place', 'You are on date, and nobody imported it. `ma` marks this cell as a.', 'ma', 'm'),
      edit('Import it', '`gg` jumps to the top, `o` opens a row below. Type “import date”, then `Esc`.', 'ggoimport date<Esc>', lacks('import date')),
      use('Come back', '`` `a `` jumps back to the very cell you marked.', '`a', '`'),
    ],
  },
];

export const draftFor = (stageId: string): Draft | undefined => DRAFTS.find(draft => draft.stage === stageId);

function columnOf(row: string, text: string, occurrence = 1): number {
  let from = -1;
  for (let count = 0; count < occurrence; count += 1) {
    from = row.indexOf(text, from + 1);
    if (from < 0) return -1;
  }
  return from;
}

/** Where to stand for a task, in the text as it is now; undefined once that text is gone. */
export function standOf(task: DraftTask, lines: readonly string[]): Position | undefined {
  if (!task.stand) return undefined;
  const col = columnOf(lines[task.stand.line] ?? '', task.stand.text, task.stand.occurrence);
  return col < 0 ? undefined : { line: task.stand.line, col };
}

/** The cell a reach task names. */
export function cellOf(draft: Draft, goal: Extract<Goal, { type: 'reach' }>): Position {
  const row = draft.lines[goal.line] ?? '';
  if (goal.text === '') return { line: goal.line, col: 0 };
  const from = columnOf(row, goal.text, goal.occurrence);
  if (from < 0) throw new Error(`${draft.stage}: no ${goal.text} in row ${goal.line + 1}`);
  return { line: goal.line, col: goal.at === 'end' ? from + goal.text.length - 1 : from };
}
