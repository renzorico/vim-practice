import type { WorldId } from '@escape/world';

export interface FinaleScene {
  readonly caption: string;
  /** How long its picture moves. Enter shows the end of it first, then goes on. */
  readonly ms: number;
}
/** The pictures of the last stage, by the id its cutscenes use. */
export const FINALE_SCENES = {
  'folio-whole': { caption: 'This is Folio, from the first row to the last.\nYou have walked all of it.', ms: 2200 },
  'folio-torn': { caption: 'The grey hand starts where you stand\nand walks back. It takes whole worlds now.', ms: 7000 },
  'rows-carried': { caption: 'The people you helped got out.\nEach of them carried one row.', ms: 3200 },
  'page-emptied': { caption: 'Then the hand stops tearing rows.\nIt takes the whole page.', ms: 5200 },
  'folio-written': { caption: 'The hand that tore Folio up\nwrites it down again.', ms: 7000 },
  'folio-home': { caption: 'Everyone who held a row is home.\nSo are you.', ms: 2600 },
  'brother-reads': { caption: 'Far away, somebody opens folio.txt.\nHe has not read it since he was small.', ms: 5200 },
  'brother-asks': { caption: 'At the end he adds a row,\nand saves it.', ms: 4200 },
} as const satisfies Readonly<Record<string, FinaleScene>>;
export type FinaleSceneId = keyof typeof FINALE_SCENES;
export const isFinaleScene = (id: string): id is FinaleSceneId => Object.hasOwn(FINALE_SCENES, id);

/** Who stands for each world, in the order of the road. */
export const WORLD_PEOPLE: Readonly<Record<Exclude<WorldId, 'last-page'>, string>> = {
  margin: 'elder', lowlands: 'lamplighter', quarry: 'ash', wordwood: 'fern', 'copper-port': 'ream', library: 'quire', 'echo-caves': 'echo',
};
/** What the page says once it is whole: the last file, as it is read. */
export const FOLIO_TEXT = ['Once someone wrote a world', 'The lamp is lit', 'The road is open', 'The ferry sails at dawn', 'The boats go out early',
  'The nets come back full', 'Every name is in a book', 'The dark answers if you call'] as const;
export const QUESTION = 'What happens next?';
