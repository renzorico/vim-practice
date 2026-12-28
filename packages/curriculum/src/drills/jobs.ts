import { createEngine } from '../../../engine/src/engine.js';
import { parseKeys, type Key } from '@escape/engine';

/** Something wrong in a file: still wrong while any of `wrong` is there or any of `right` is missing. */
export interface JobFault {
  /** What is wrong, never which key to press. */
  readonly fault: string;
  readonly wrong?: readonly string[];
  readonly right?: readonly string[];
}

/** A real file with several things wrong. No key is named: the player picks the tools. */
export interface Job {
  readonly id: string;
  readonly file: string;
  readonly title: string;
  readonly why: string;
  /** The stage whose keys, with all before it, are enough. */
  readonly stage: string;
  readonly lines: readonly string[];
  readonly faults: readonly JobFault[];
  /** A short way, ending in Normal mode. The text to reach is whatever Vim makes of it. */
  readonly route: string;
}

export const JOBS: readonly Job[] = [
  {
    id: 'agenda', file: 'tuesday.md', title: 'The plan for Tuesday', why: 'Six people get this in two minutes.', stage: 'harbour',
    lines: ['# Plan for Tuesday', '', '10:00 Coffee and names', '12:00 Lunch', '11:00 The new shop page', '14:00 Questions', '14:00 Questions', '',
      'Bring your laptop and your charger.', 'Room 4, second floor'],
    faults: [
      { fault: 'Lunch comes after the shop page', wrong: ['12:00 Lunch\n11:00'] },
      { fault: 'Questions is there twice', wrong: ['Questions\n14:00'] },
      { fault: 'It is room 7', wrong: ['Room 4'], right: ['Room 7'] },
      { fault: 'The last row needs its full stop', right: ['floor.'] },
    ],
    route: '3jddpjddGwr7A.<Esc>',
  },
  {
    id: 'settings', file: 'settings.ini', title: 'The shop has a new name', why: 'The shop moves to its new address tonight.', stage: 'harbour',
    lines: ['[mail]', 'server = mail.old-shop.com', 'port = 25', 'sender = info@old-shop.com', '# password was: lantern', 'retries = 1', '', '[page]', 'title = Old Shop'],
    faults: [
      { fault: 'Both addresses say new-shop now', wrong: ['old-shop'], right: ['mail.new-shop', '@new-shop'] },
      { fault: 'Nobody should read that password', wrong: ['password'] },
      { fault: 'Try 3 times, not once', wrong: ['retries = 1'], right: ['retries = 3'] },
      { fault: 'The title is New Shop', wrong: ['Old Shop'], right: ['New Shop'] },
    ],
    route: 'jfocwnew<Esc>2jb.jdd$r3G0fOcwNew<Esc>',
  },
  {
    id: 'cart', file: 'cart.js', title: 'The cart is always free', why: 'Every order today came to 0.', stage: 'contract',
    lines: ['const cart = [];', 'const shop = "test shop";', '', 'function add(item, price, old) {', '  cart.push(item, 0);', '  console.log("here");',
      '  show("Added!");', '}', '', 'add("lamp", 10);', 'add("map", 1);'],
    faults: [
      { fault: 'The shop is called Harbour Books', wrong: ['test shop'], right: ['"Harbour Books"'] },
      { fault: 'Nothing uses old', wrong: [', old'], right: ['(item, price)'] },
      { fault: 'Push the price, not 0', wrong: ['item, 0'], right: ['push(item, price)'] },
      { fault: 'Take out the test print', wrong: ['console.log'] },
      { fault: 'A map costs 4', wrong: ['"map", 1'], right: ['"map", 4'] },
    ],
    route: 'jci"Harbour Books<Esc>2j0f,;dt)j$bbcwprice<Esc>jddG0f1r4',
  },
  {
    id: 'page', file: 'shop.html', title: 'The page before it goes out', why: 'You wrote it as a draft, and now it goes on the web.', stage: 'contract',
    lines: ['<html>', '  <title>Untitled</title>', '  <a href="test.html">Shop</a>', '  <a href="about.html">About</a>',
      '  <p>Open 9 to 5 (not really) every day.</p>', '  <p>Call us.</p>', '  <p>Call us.</p>', '</html>'],
    faults: [
      { fault: 'The title is Harbour Books', wrong: ['Untitled'], right: ['<title>Harbour Books</title>'] },
      { fault: 'Shop leads to shop.html', wrong: ['test.html'], right: ['"shop.html"'] },
      { fault: 'Nobody should read the remark', wrong: ['(not really)', '5  every'], right: ['5 every'] },
      { fault: 'Call us once', wrong: ['us.</p>\n  <p>Call'] },
    ],
    route: 'jwcitHarbour Books<Esc>j0f"lcwshop<Esc>2jf(da(xjdd',
  },
  {
    id: 'stock', file: 'stock.md', title: 'The price list for June', why: 'It hangs next to the door from tomorrow.', stage: 'study',
    lines: ['# Prices for June', '', '| item | old | price |', '| lamp | 9   | 10    |', '| map  | 3   | 4     |', '| rope | 11  | 12    |', '',
      'TODO: ask Ana about the rope', 'TODO: look at the maps again', '', 'Prices are from May.'],
    faults: [
      { fault: 'Take out the old prices', wrong: ['| old', '| 11 '], right: ['| item | price |', '| rope | 12'] },
      { fault: 'The notes to yourself go', wrong: ['TODO'] },
      { fault: 'The last row says June', wrong: ['from May'], right: ['from June'] },
    ],
    route: '}jfo<C-v>3j5ld}jdapfMcwJune<Esc>',
  },
  {
    id: 'report', file: 'report.py', title: 'The report that does not start', why: 'Python stops at the first row it cannot read.', stage: 'program',
    lines: ['max_rows = 99', '', 'def report(tbl):', 'rows = read(tbl)', 'for row in rows[:MAX_ROWS]:', '  print(row)', 'print("end of", tbl)', '', 'report("june.csv")', 'report("june.csv")'],
    faults: [
      { fault: 'The first name is MAX_ROWS too', wrong: ['max_rows'], right: ['MAX_ROWS = '] },
      { fault: 'It stops one row too early: 100', wrong: ['= 99'], right: ['= 100'] },
      { fault: 'Write table, not tbl', wrong: ['tbl'], right: ['table'] },
      { fault: 'Four rows belong inside report', right: ['\n  rows =', '\n  for row', '\n    print(row)', '\n  print("end'] },
      { fault: 'One report is enough', wrong: ['csv")\nreport'] },
    ],
    route: 'gUw<C-a>:%s/tbl/table<CR>>3kGdd',
  },
  {
    id: 'letter', file: 'ortega.txt', title: 'A letter to a customer', why: 'The boat is late, and they should know today.', stage: 'program',
    lines: ['Dear Ms Ortega,', '', 'thank you for your order of 9 maps. The maps', 'are on the boat that leaves on Friday.',
      'It comes in on Friday night, so the maps', 'are with you ON TUESDAY.', '', 'Yours,', 'The map shop'],
    faults: [
      { fault: 'Start with a capital', wrong: ['\nthank'], right: ['Thank'] },
      { fault: 'They ordered 10 maps', wrong: ['9 maps'], right: ['10 maps'] },
      { fault: 'The boat leaves and comes in on Monday', wrong: ['Friday'], right: ['leaves on Monday', 'in on Monday'] },
      { fault: 'Do not shout: on Tuesday', wrong: ['ON', 'TUESDAY', 'tuesday'], right: ['on Tuesday.'] },
    ],
    route: 'jj~<C-a>:%s/Fri/Mon<CR>jguu$b~',
  },
  {
    id: 'deploy', file: 'deploy.yml', title: 'Version 4 goes out', why: 'The robot that puts the site online reads this file.', stage: 'program',
    lines: ['name: Publish', 'version: 3', '', 'steps:', '    - test', '    - build', '    - publish', '', 'servers: ["beta1",', '  "beta2"]', 'notify: beta@example.com'],
    faults: [
      { fault: 'This is version 4', wrong: ['version: 3'], right: ['version: 4'] },
      { fault: 'The steps stand two spaces too far in', wrong: ['    -'], right: ['\n  - test', '\n  - build', '\n  - publish'] },
      { fault: 'Both servers on one row', wrong: ['",\n'], right: ['1", "'] },
      { fault: 'beta is called next now', wrong: ['beta'], right: ['next1', 'next2', 'next@'] },
    ],
    route: 'j<C-a>3j<2j}jJ:%s/beta/next/g<CR>',
  },
  {
    id: 'guests', file: 'guests.html', title: 'The guest list goes online', why: 'Somebody pasted it from a table, last names first.', stage: 'roll',
    lines: ['<p>Map evening, 15 May</p>', '<p>These people are coming:</p>', '<ul>', 'Blum, Rosa', 'Ortega, Lin', 'Haddad, Sami', 'Novak, Jana', 'Silva, Tomas', 'Weber, Ines', '</ul>'],
    faults: [
      { fault: 'The evening is on 16 May', wrong: ['15 May'], right: ['16 May'] },
      { fault: 'First name first, no comma: Rosa Blum', wrong: ['Blum,', 'Ortega,', 'Haddad,', 'Novak,', 'Silva,', 'Weber,'], right: ['Rosa Blum', 'Lin Ortega', 'Sami Haddad', 'Jana Novak', 'Tomas Silva', 'Ines Weber'] },
      { fault: 'Every name between <li> and </li>', wrong: ['\nBlum', '\nOrtega', '\nHaddad', '\nNovak', '\nSilva', '\nWeber', '\nRosa', '\nLin', '\nSami', '\nJana', '\nTomas', '\nInes', 'Blum\n', 'Ortega\n', 'Haddad\n', 'Novak\n', 'Silva\n', 'Weber\n', 'Rosa\n', 'Lin\n', 'Sami\n', 'Jana\n', 'Tomas\n', 'Ines\n'], right: ['<li>', '</li>'] },
    ],
    route: '<C-a>3jqa0"bdw2xA <Esc>"bpI<li><Esc>A</li><Esc>jq5@a',
  },
];

const engine = createEngine();
const targets = new Map<string, readonly string[]>();

export function jobRoute(job: Job): readonly Key[] {
  return parseKeys(job.route);
}

/** The text the job is about: what the short way leaves behind. */
export function jobTarget(job: Job): readonly string[] {
  const known = targets.get(job.id);
  if (known) return known;
  let state = engine.init(job.lines, { line: 0, col: 0 });
  for (const key of jobRoute(job)) {
    const step = engine.step(state, key);
    if (step.error !== null) throw new Error(`Job ${job.id}: ${key} failed: ${step.error.message}`);
    state = step.state;
  }
  targets.set(job.id, state.lines);
  return state.lines;
}

export function faultMended(fault: JobFault, lines: readonly string[]): boolean {
  const text = lines.join('\n');
  return (fault.wrong ?? []).every(part => !text.includes(part)) && (fault.right ?? []).every(part => text.includes(part));
}
