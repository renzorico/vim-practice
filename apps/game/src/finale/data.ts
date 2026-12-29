export interface FinaleScene {
  readonly caption: string;
  /** How long its picture moves. Enter shows the end of it first, then goes on. */
  readonly ms: number;
}
/** The pictures of the last stage, by the id its cutscenes use. */
export const FINALE_SCENES = {
  'brother-reads': { caption: 'Far away, somebody opens folio.txt.\nHe has not read it since he was small.', ms: 5200 },
  'brother-asks': { caption: 'At the end he adds a row,\nand saves it.', ms: 4200 },
} as const satisfies Readonly<Record<string, FinaleScene>>;
export type FinaleSceneId = keyof typeof FINALE_SCENES;
export const isFinaleScene = (id: string): id is FinaleSceneId => Object.hasOwn(FINALE_SCENES, id);

/** What the page says once it is whole: the last file, as it is read. */
export const FOLIO_TEXT = ['Once someone wrote a world', 'The lamp is lit', 'The road is open', 'The ferry sails at dawn', 'The boats go out early',
  'The nets come back full', 'Every name is in a book', 'The dark answers if you call'] as const;
export const QUESTION = 'What happens next?';
