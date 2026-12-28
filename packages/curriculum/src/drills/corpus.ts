/**
 * Drill text: short real files, because real Vim edits files. A rep takes neighbouring rows of one file, so
 * what stands around the edit belongs with it.
 * Rules (checked in drills.test.ts): ASCII, no tabs, 29-47 characters, no run of 4 identical letters,
 * single spaces between words, and prose rows are sentences with a full stop.
 */
export type CorpusKind = 'prose' | 'code';

export interface CorpusFile {
  readonly name: string;
  readonly kind: CorpusKind;
  readonly lines: readonly string[];
}

export interface CorpusLine {
  readonly kind: CorpusKind;
  readonly file: string;
  readonly text: string;
}

export const FILES: readonly CorpusFile[] = [
  {
    name: 'keeper-log.txt', kind: 'prose', lines: [
      'The lamp was lit at six and burned all night.',
      'A ferry passed at nine without its whistle.',
      'Wind from the north, too strong for the boat.',
      'Two crates of oil arrived, one of them empty.',
      'The clerk says the second crate never left.',
      'Fog until noon, so the bell rang every hour.',
      'Nobody answered the bell from the other side.',
      'The rope on the east stairs needs changing.',
      'Mira sent bread and a letter for the Scribe.',
      'The letter is still on the table, unopened.',
      'Heavy rain, and water under the kitchen door.',
      'The glass was cleaned twice, inside and out.',
      'A gull broke the small window on the stairs.',
      'The new window came on the afternoon ferry.',
      'It does not fit, so a board covers the hole.',
      'Oil for nine nights, if the nights are short.',
      'The harbour lights were late again on Monday.',
      'Someone walked the beach with a lamp at four.',
      'There were no footprints in the morning.',
      'The big lens turns slowly when it is cold.',
      'Grease for the wheel is down to one small tin.',
      'Tilde came up the stairs and asked for a map.',
      'We have one map, and its coast is wrong.',
      'The lamp was lit at six, as on every night.',
    ],
  },
  {
    name: 'handover.txt', kind: 'prose', lines: [
      'The alarm code changed in the last days of May.',
      'Ask Ana for the new one, never by email.',
      'Deliveries come to the side door before nine.',
      'Sign for them only after counting the boxes.',
      'The printer jams when the paper is damp.',
      'Open the back, pull the green lever, and wait.',
      'Returned books go on the trolley by the desk.',
      'Check each one for notes between the pages.',
      'The card reader needs a restart on Mondays.',
      'Cash is counted twice and noted in the book.',
      'Regular customers may pay once a month.',
      'Their names are on the list inside the drawer.',
      'The school order is late and they know it.',
      'Call them on Wednesday, after morning class.',
      'The heating turns itself off at half past six.',
      'Nobody has found out how to change that.',
      'Posters for the reading go up this weekend.',
      'The author arrives by train and needs a lift.',
      'Keep twelve chairs free for the book club.',
      'Water the plant in the window on Tuesdays.',
      'The cat belongs next door, whatever it says.',
      'Lock the storeroom even when you are inside.',
      'The spare keys hang behind the calendar.',
      'Thank you for looking after all of this.',
    ],
  },
  {
    name: 'reply.txt', kind: 'prose', lines: [
      'Thank you for writing to us on Monday.',
      'We are sorry the parcel arrived so late.',
      'The courier lost the label in Zaragoza.',
      'Your books left our shop the same morning.',
      'We have returned the shipping cost to you.',
      'The money should arrive before Friday.',
      'Please keep the second copy as a present.',
      'Write to me directly if anything is missing.',
    ],
  },
  {
    name: 'meeting-notes.txt', kind: 'prose', lines: [
      'The new website goes live on the third of May.',
      'Ana writes the text for the opening page.',
      'Tom checks every form on a slow connection.',
      'The old prices must disappear before launch.',
      'Nobody has tested the search on real titles.',
      'Photos of the shop are still too dark to use.',
      'The budget covers two more weeks of work.',
      'Next meeting on Thursday, without slides.',
    ],
  },
  {
    name: 'release-notes.md', kind: 'prose', lines: [
      'Search now ignores accents and capitals.',
      'Orders can be cancelled until they are packed.',
      'The basket keeps its books after you sign out.',
      'Invoices show the tax number of the company.',
      'Fixed a crash when the postcode was empty.',
      'Fixed the wrong total on orders with a coupon.',
      'Old links to the blog lead to the new pages.',
      'The next version needs a newer browser.',
    ],
  },
  {
    name: 'cover-letter.txt', kind: 'prose', lines: [
      'I am writing about the post of data analyst.',
      'My last team worked on prices for hotels.',
      'I built the reports that they read each day.',
      'Before that I taught statistics in Lisbon.',
      'I like small teams and very clear questions.',
      'Your article on forecasts made me apply.',
      'I could start in the second week of March.',
      'A short portfolio is attached to this email.',
    ],
  },
  {
    name: 'harbour-rules.txt', kind: 'prose', lines: [
      'The ferry leaves when the lamp turns green.',
      'Crates stay behind the yellow rope at night.',
      'Every name in the ledger needs a witness.',
      'Copies have no shadow, so check the ground.',
      'Nobody ties a boat to the old iron ring.',
      'The Harbourmaster keeps the only spare key.',
      'Lost cargo belongs to whoever reports it.',
      'Ring the bell twice when the Unwriter comes.',
    ],
  },
  {
    name: 'import_orders.py', kind: 'code', lines: [
      'import csv, json, sys, datetime',
      'from pathlib import Path, PurePath',
      'from shop.orders import Order, parse_row',
      'from shop.mail import send_report',
      'SOURCE = Path("data/orders-2026.csv")',
      'TARGET = Path("build/orders.json")',
      'COLUMNS = ["id", "name", "total", "date"]',
      'DEFAULTS = {"currency": "EUR", "paid": False}',
      'rows = list(csv.reader(SOURCE.open()))',
      'header, rows = rows[0], rows[1:]',
      'assert header == COLUMNS, "unexpected header"',
      'orders = [parse_row(row) for row in rows]',
      'paid = [one for one in orders if one.paid]',
      'total = sum(order.total for order in paid)',
      'average = round(total / len(paid), 2)',
      'latest = max(order.date for order in orders)',
      'names = sorted({order.name for order in paid})',
      'report = {"total": total, "average": average}',
      'report["latest"] = latest.isoformat()',
      'report["customers"] = ", ".join(names)',
      'text = json.dumps(report, indent=2)',
      'TARGET.write_text(text, encoding="utf-8")',
      'print(f"{len(orders)} orders, {total} paid")',
      'send_report(to="ana@example.com", body=text)',
    ],
  },
  {
    name: 'checkout.js', kind: 'code', lines: [
      'const cart = loadCart(window.localStorage);',
      'const form = document.querySelector("form");',
      'const button = form.querySelector("button");',
      'const query = new URLSearchParams(search);',
      'const coupon = query.get("coupon") ?? "none";',
      'const prices = cart.items.map(toPrice);',
      'const subtotal = prices.reduce(add, 0);',
      'const shipping = subtotal > 50 ? 0 : 4.95;',
      'const total = subtotal + shipping;',
      'const rates = { spain: 21, italy: 22 };',
      'const tax = percent(total, rates[country]);',
      'const money = new Intl.NumberFormat("es-ES");',
      'button.textContent = `Pay ${money.format(1)}`;',
      'button.disabled = cart.items.length === 0;',
      'form.addEventListener("submit", sendOrder);',
      'form.addEventListener("reset", clearCart);',
      'window.addEventListener("offline", warn);',
      'if (coupon === "SPRING") applyCoupon(cart);',
      'if (!cart.email) askForEmail(form, button);',
      'fetch("/api/stock").then(showStock, warn);',
      'document.title = `Checkout, ${cart.length}`;',
      'saveCart({ items: cart.items, coupon });',
      'track("checkout", { total, coupon, tax });',
      'export { cart, total, coupon, sendOrder };',
    ],
  },
  {
    name: 'index.html', kind: 'code', lines: [
      '<title>Harbour Books, second hand</title>',
      '<a href="/shop" class="link">Shop</a>',
      '<h1 class="title">Books by the sea</h1>',
      '<p class="note">Open from ten to six.</p>',
      '<button type="submit">Send</button>',
      '<a href="/visit" class="link">Visit us</a>',
      '<label for="email">Your email</label>',
      '<small>Harbour Books, Barcelona</small>',
    ],
  },
  {
    name: 'styles.css', kind: 'code', lines: [
      'body { margin: 0; font-family: sans-serif; }',
      'a { color: navy; text-decoration: none; }',
      '.title { font-size: 40px; color: black; }',
      '.note { padding: 12px; color: dimgray; }',
      '.link { margin-right: 16px; color: teal; }',
      'button { border: none; background: teal; }',
      'input { width: 100px; border-radius: 4px; }',
      'footer { margin-top: 48px; color: gray; }',
    ],
  },
  {
    name: 'settings.toml', kind: 'code', lines: [
      'name = "harbour-books-website"',
      'description = "The site of the book shop"',
      'authors = ["Ana Ruiz", "Tom Berg"]',
      'keywords = ["books", "sea", "second hand"]',
      'database = { host = "localhost", port = 5432 }',
      'languages = ["en", "es", "ca", "fr"]',
      'contact = "hello@example.com"',
      'theme = { dark = "navy", light = "sand" }',
    ],
  },
  {
    name: 'report.sql', kind: 'code', lines: [
      'CREATE TABLE orders (id INT, total NUMERIC);',
      'CREATE INDEX by_date ON orders (created_at);',
      'INSERT INTO cities (name) VALUES ("Girona");',
      'SELECT name, email FROM users WHERE active;',
      'SELECT city, COUNT(id) FROM users GROUP BY 1;',
      'UPDATE orders SET paid = true WHERE id = 42;',
      'DELETE FROM sessions WHERE expires_at < NOW();',
      'ALTER TABLE users ADD COLUMN phone TEXT;',
    ],
  },
  {
    name: 'deploy.sh', kind: 'code', lines: [
      'npm run build && echo "build finished"',
      'git tag "v2.4.0" && git push --tags',
      'docker build -t shop:latest -f Dockerfile .',
      'docker run -p 8080:80 --name shop nginx',
      'curl -s http://localhost:8080/health | jq .',
      'rsync -az build/ deploy@example.com:/srv/shop',
      'ssh deploy@example.com "service nginx reload"',
      'tar -czf "backup.tgz" data/ uploads/ logs/',
    ],
  },
  {
    name: 'test_orders.py', kind: 'code', lines: [
      'assert parse_row(["7", "Ana"]).name == "Ana"',
      'assert add([]) == 0, "an empty list is zero"',
      'assert is_paid({"paid": True, "total": 12})',
      'assert load("orders.csv")[0]["id"] == "1001"',
      'assert slug("Harbour Books") == "harbour-books"',
      'assert mean([2, 4, 6]) == 4, "wrong mean"',
      'assert names(orders) == ["Ana", "Bo", "Cleo"]',
      'assert "total" in report(orders), "no total"',
    ],
  },
];

export const CORPUS: readonly CorpusLine[] = FILES.flatMap(({ name, kind, lines }) =>
  lines.map(text => ({ kind, file: name, text })));

/** Words for change drills: short, common, safe to type. */
export const WORDS: readonly string[] = [
  'old', 'new', 'east', 'west', 'stone', 'lamp', 'road', 'wall', 'page', 'row', 'sea', 'well',
  'save', 'rows', 'path', 'name', 'list', 'true', 'none', 'data', 'line', 'open', 'read',
];

/** What a hand leaves in the text when it thought Vim was in normal mode. */
export const STRAY_KEYS: readonly string[] = ['j', 'k', 'jk', 'kj', 'hjk', 'jkl', 'lkj', 'hjkl', 'lkjh'];

const NOTES = ['ask Ana about this part', 'check the dates again', 'find a better word here', 'add a photo of the shop', 'make this part shorter'];
const SAID = ['here', 'got this far', 'why is this empty', 'test', 'delete me'];

/** Rows somebody meant to take out again: a test print in a program, a note to oneself anywhere else. */
export function leftovers(file: string): { readonly what: string; readonly rows: readonly string[] } {
  if (file.endsWith('.py')) return { what: 'test print', rows: SAID.map(said => `print("${said}")`) };
  if (file.endsWith('.js')) return { what: 'test print', rows: SAID.map(said => `console.log("${said}");`) };
  if (file.endsWith('.sh')) return { what: 'test print', rows: SAID.map(said => `echo "${said}"`) };
  return { what: 'note', rows: NOTES.map(note => `TODO: ${note}`) };
}

/** Two words that a sentence loses nothing without, and one word: all too long for a count of `x` in two keys. */
export const FILLER_WORDS: readonly string[] = ['basically', 'literally', 'obviously', 'certainly', 'absolutely', 'definitely'];
export const FILLER_PAIRS: readonly string[] = ['quite frankly', 'once again', 'very clearly', 'more precisely'];

/** A form with one value filled in, and rows that want the same value. Its foot keeps `}` from being a way to them. */
export interface FormField { readonly label: string; readonly value: string; readonly blanks: readonly [string, string] }
export interface Form { readonly file: string; readonly head: string; readonly foot: string; readonly fields: readonly [FormField, FormField] }
export const FORMS: readonly Form[] = [
  { file: 'parcel.txt', head: 'Parcel 12, Copper Port', foot: 'Weight: 4 kg', fields: [
    { label: 'Sender: ', value: 'Ream', blanks: ['Payer: ', 'Return it to: '] }, { label: 'Cargo: ', value: 'rope', blanks: ['Crate: ', 'Written on the box: '] }] },
  { file: 'invoice.txt', head: 'Invoice 2026-118', foot: 'Total: 48 euros', fields: [
    { label: 'Customer: ', value: 'Fernandez', blanks: ['Ship to: ', 'Send the bill to: '] }, { label: 'City: ', value: 'Girona', blanks: ['From: ', 'Deliver it in: '] }] },
  { file: 'booking.txt', head: 'Booking, two nights', foot: 'Paid: no', fields: [
    { label: 'Guest: ', value: 'Okafor', blanks: ['Payer: ', 'Name on the door: '] }, { label: 'Room: ', value: 'twelve', blanks: ['Key: ', 'Breakfast for room: '] }] },
  { file: 'release.yml', head: 'version: 2', foot: 'notify: true', fields: [
    { label: 'branch: ', value: 'main', blanks: ['source: ', 'deploy_from: '] }, { label: 'owner: ', value: 'marta', blanks: ['author: ', 'approved_by: '] }] },
];

/**
 * The same word at the start of three rows, all to change together. The new word is never the longer one:
 * after typing it, `j` must land inside the next old word, where `.` changes it.
 */
export const STATUS_LISTS: readonly { readonly file: string; readonly from: string; readonly to: string; readonly rows: readonly [string, string, string] }[] = [
  { file: 'pages.txt', from: 'draft', to: 'live', rows: ['the opening page', 'the price list', 'the contact form'] },
  { file: 'orders.txt', from: 'waiting', to: 'packed', rows: ['two maps for Girona', 'a dictionary for Tom', 'the school order'] },
  { file: 'chores.txt', from: 'later', to: 'done', rows: ['clean the lamp', 'count the oil', 'mend the east stairs'] },
  { file: 'invites.txt', from: 'invited', to: 'coming', rows: ['Mira and her brother', 'the Harbourmaster', 'the whole book club'] },
];

/** Classes that no longer need the parent named in their brackets. */
export const CLASSES: readonly string[] = [
  'class OrderReport(BaseReport):', 'class Basket(dict):', 'class Invoice(PdfDocument):', 'class Reader(ParserMixin):', 'class Shelf(Storage):',
];

/** Three quoted values that should all be the same. */
export const QUOTED_LISTS: readonly { readonly file: string; readonly to: string; readonly rows: readonly [string, string, string] }[] = [
  { file: 'theme.toml', to: 'logo.svg', rows: ['icon = "old.png"', 'cover = "blank.png"', 'share_image = "draft.png"'] },
  { file: 'hosts.toml', to: 'db.example.com', rows: ['orders = "localhost"', 'users = "10.0.0.4"', 'mail = "test-server"'] },
  { file: 'labels.js', to: 'Buy', rows: ['shop.button = "Order now";', 'cart.button = "Get it";', 'page.button = "Purchase";'] },
];

/** A program with one badly named thing in three rows: `@` stands for the name. */
export const RENAMES: readonly { readonly file: string; readonly from: string; readonly to: string; readonly rows: readonly string[] }[] = [
  { file: 'price.js', from: 'amt', to: 'price', rows: ['const form = readForm(page);', 'const @ = readNumber(form);', 'const rate = rates[country];', 'const tax = percent(@, rate);', 'showTax(tax);', 'saveOrder(form, @ + tax);'] },
  { file: 'members.py', from: 'usr', to: 'member', rows: ['members = load("members.csv")', 'for @ in members:', '  if days_left() > 7: continue', '  print(@, "leaves soon")', '  body = template("renew")', '  send(body, to=@)'] },
  { file: 'backup.sh', from: 'dst', to: 'target', rows: ['set -e', '@="backups/today"', 'echo "starting"', 'mkdir -p "$@"', 'cp orders.csv notes.txt "$@"', 'echo "finished"'] },
];

/** A question quoted in an email, and the rows around it. */
export const QUOTED_MAIL: readonly (readonly string[])[] = [
  ['>Are you open on Sunday?', '>I would like to bring', '>a box of old maps.', 'We are, from ten to two.', 'Bring the box to the side door.'],
  ['>My parcel has not come.', '>The website says it has.', '>Could you look into it?', 'It went to your neighbour.', 'They have it in the hall.'],
  ['>Do you buy whole libraries?', '>My aunt left four rooms', '>full of travel books.', 'We do, and gladly.', 'When may we come and look?'],
];

/** Three rows of a file; the middle one has something between brackets or quotes to empty or to change. */
export interface Snippet { readonly file: string; readonly rows: readonly [string, string, string]; readonly to: string }
const snippet = (file: string, first: string, edited: string, last: string, to = ''): Snippet => ({ file, rows: [first, edited, last], to });

/** Calls that work with nothing in their brackets. */
export const EMPTY_CALLS: readonly Snippet[] = [
  snippet('checkout.js', 'clearCart(cart);', 'resetForm(oldValues);', 'showThanks();'),
  snippet('report.py', 'from shop import load_all', 'rows = load_all(limit=50)', 'print(len(rows))'),
  snippet('server.js', 'const server = createServer(app);', 'server.start(debugMode);', 'console.log("ready");'),
  snippet('backup.py', 'copy("orders.csv", "backup/")', 'finish(verbose=True)', 'print("done")'),
];
export const CHANGED_CALLS: readonly Snippet[] = [
  snippet('report.py', 'rows = load("orders.csv")', 'for row in range(10, 99):', '  print(rows[row])', '500'),
  snippet('cart.js', 'const cart = loadCart();', 'if (cart.closed) showHelp;', 'render(cart);', 'user.new'),
  snippet('users.sql', 'SELECT city,', '  COUNT(id)', 'FROM users GROUP BY city;', 'email'),
  snippet('styles.css', '.menu {', '  width: calc(50px - 4px);', '}', '100vw'),
];
/** Secrets somebody left in a file. */
export const SECRETS: readonly Snippet[] = [
  snippet('settings.toml', 'user = "shop"', 'password = "harbour-1987"', 'port = 5432'),
  snippet('mail.py', 'HOST = "mail.example.com"', 'API_KEY = "test-key-118"', 'RETRIES = 3'),
  snippet('deploy.yml', 'region: "west"', 'token: "not-a-real-token"', 'retries: 2'),
];
export const CHANGED_QUOTES: readonly Snippet[] = [
  snippet('site.toml', 'theme = "sand"', 'title = "My first website"', 'year = 2026', 'Harbour Books'),
  snippet('site.toml', 'currency = "EUR"', 'language = "english"', 'pages = 12', 'catalan'),
  snippet('orders.py', 'if not rows:', '  raise ValueError("oops")', 'total = sum(rows)', 'no rows left'),
  snippet('index.html', '<nav>', '  <a href="/shop-old">Shop</a>', '</nav>', 'books.html'),
];

/** One word that is wrong in the whole file. `lines` holds it more than once on some row, or `g` would not matter. */
export interface Swap { readonly file: string; readonly why: string; readonly from: string; readonly to: string; readonly lines: readonly string[] }
export const SWAPS: readonly Swap[] = [
  { file: 'invitation.txt', why: 'The party moves to Sunday', from: 'Friday', to: 'Sunday',
    lines: ['Dear all, the party is on Friday.', 'Friday at eight, not Friday at nine.', 'Bring food on Friday, not before.'] },
  { file: 'manual.txt', why: 'The button got a new name', from: 'Send', to: 'Share',
    lines: ['Press Send when the page is ready.', 'If Send is grey, save first, then Send.', 'You can Send a page only once.'] },
  { file: 'links.html', why: 'The site is safe now', from: 'http:', to: 'https:',
    lines: ['<a href="http://shop.example.com">Shop</a>', '<a href="http://a.example">http://a.example</a>', '<a href="http://maps.example">Maps</a>'] },
  { file: 'config.yml', why: 'The test server is called next', from: 'beta', to: 'next',
    lines: ['server: beta.example.com', 'copy: beta/pages to beta/old', 'mail: beta@example.com'] },
];

/** Blocks of code with their right indent, two spaces a step. The exercises take some of it away. */
export const BLOCKS: readonly { readonly file: string; readonly lines: readonly string[] }[] = [
  { file: 'cart.js', lines: ['function addToCart(item) {', '  cart.push(item);', '  showTotal(cart);', '  save(cart);', '}'] },
  { file: 'menu.css', lines: ['.menu {', '  display: flex;', '  gap: 8px;', '  color: navy;', '}'] },
  { file: 'list.html', lines: ['<ul>', '  <li>Maps</li>', '  <li>Books</li>', '  <li>Lamps</li>', '</ul>'] },
  { file: 'deploy.yml', lines: ['steps:', '  - install', '  - test', '  - publish', 'notify: true'] },
];

/** Names written in small letters that the rest of the file writes in capitals. */
export const CONSTANTS: readonly { readonly file: string; readonly name: string; readonly lines: readonly [string, string, string] }[] = [
  { file: 'limits.js', name: 'max_pages', lines: ['const @ = 40;', 'if (pages > MAX_PAGES) stop();', 'show(pages, "of", MAX_PAGES);'] },
  { file: 'shop.py', name: 'tax_rate', lines: ['@ = 21', 'tax = total * TAX_RATE / 100', 'print(TAX_RATE, tax)'] },
  { file: 'mail.js', name: 'sender', lines: ['const @ = "ana@example.com";', 'send(SENDER, letter);', 'log("sent by", SENDER);'] },
];
/** Words somebody typed with Caps Lock on. */
export const SHOUTED: readonly { readonly file: string; readonly lines: readonly [string, string, string]; readonly word: string }[] = [
  { file: 'notice.txt', word: 'PLEASE', lines: ['The library is closed on Monday.', 'So PLEASE bring your books on Tuesday.', 'Thank you for your patience.'] },
  { file: 'chat.txt', word: 'TOMORROW', lines: ['The boat is late again.', 'It leaves TOMORROW at six, they say.', 'I will wait at the jetty.'] },
  { file: 'review.txt', word: 'REALLY', lines: ['I read it in one evening.', 'The ending is REALLY good, and sad.', 'My brother has it now.'] },
];

/** A row cut in two by a narrow window or a mail program. `parts` join with one space. */
export const CUT_ROWS: readonly { readonly file: string; readonly before: string; readonly parts: readonly [string, string, string]; readonly after: string }[] = [
  { file: 'mail.txt', before: 'Hi Tom,', parts: ['the keys are with', 'the neighbour, and the', 'plants need water.'], after: 'See you on Sunday.' },
  { file: 'colours.js', before: '// for the shop', parts: ['const colours = ["red",', '  "green", "blue",', '  "yellow"];'], after: 'paint(colours);' },
  { file: 'steps.md', before: 'How to publish', parts: ['Run the tests, then', 'build the site, then', 'push it.'], after: 'Ask Ana if it fails.' },
];

/** Numbers one or a few steps away from right. */
export const COUNTERS: readonly { readonly file: string; readonly why: string; readonly lines: readonly [string, string, string]; readonly by: number }[] = [
  { file: 'package.json', why: 'A new version goes out', lines: ['"name": "harbour-books",', '"version": 99,', '"private": true,'], by: 1 },
  { file: 'minutes.txt', why: 'This is the next meeting', lines: ['Notes by Marta', 'Meeting number 109', 'Six people came.'], by: 1 },
  { file: 'stock.csv', why: 'Three lamps were sold', lines: ['maps, 12', 'lamps, 101', 'books, 40'], by: -3 },
  { file: 'layout.css', why: 'The picture is 5 too narrow', lines: ['.photo {', '  width: 398px;', '}'], by: 5 },
];

/** Rows that all lack the same ending. */
export const UNENDED: readonly { readonly file: string; readonly why: string; readonly rows: readonly string[]; readonly end: string }[] = [
  { file: 'sail.js', why: 'Every row of this program ends with a semicolon', rows: ['openSails()', 'const wind = readWind()', 'turnTo(wind)', 'log("on our way")'], end: ';' },
  { file: 'fruit.json', why: 'Every row of this list ends with a comma', rows: ['"apples"', '"dark plums"', '"figs"', '"small oranges"'], end: ',' },
  { file: 'todo.txt', why: 'All four are finished', rows: ['Wash the deck', 'Buy rope', 'Call Marta about the lamp', 'Lock the door'], end: ' (done)' },
];

/** Plain rows that need the same thing before and after them. */
export const UNWRAPPED: readonly { readonly file: string; readonly why: string; readonly rows: readonly string[]; readonly before: string; readonly after: string }[] = [
  { file: 'menu.html', why: 'Each name is an item of the menu', rows: ['Home', 'Our maps', 'Orders', 'Write to us'], before: '<li>', after: '</li>' },
  { file: 'crew.py', why: 'Python wants quotes around each name and a comma after it', rows: ['Marta', 'Lin', 'Tomas', 'Sami'], before: '"', after: '",' },
  { file: 'debug.js', why: 'Print each of these while you look for the mistake', rows: ['page', 'lines.length', 'cursor', 'user.name'], before: 'log(', after: ');' },
  { file: 'notes.md', why: 'Two stars before and after make a row bold', rows: ['Friday', 'Bring the maps', 'Ask Lin', 'Pay the boat'], before: '**', after: '**' },
];

/** A name and a number on each row, to become data. */
export const PAIRS: readonly { readonly file: string; readonly why: string; readonly rows: readonly string[]; readonly between: string; readonly end: string }[] = [
  { file: 'prices.py', why: 'The shop reads prices as `"tea": 4,`', rows: ['tea 4', 'coffee 6', 'honey 11', 'rice 3'], between: '":', end: ',' },
  { file: 'sizes.js', why: 'The page reads sizes as `"photo": 640,`', rows: ['photo 640', 'icon 32', 'banner 1200', 'stamp 90'], between: '":', end: ',' },
  { file: 'ages.py', why: 'Python reads ages as `"Lin": 41,`', rows: ['Lin 41', 'Marta 38', 'Sami 9', 'Tomas 67'], between: '":', end: ',' },
];
