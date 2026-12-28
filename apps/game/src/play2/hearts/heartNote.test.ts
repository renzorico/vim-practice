import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { stages } from '../content.js';
import { HelpHere } from '../help/HelpHere.js';
import { twoStarLimit } from '../progress.js';
import { threeStarRule } from '../scoreText.js';
import { ObjectiveHud } from '../../story-ui/ObjectiveHud.js';
import { StageClearCard } from '../StageClearCard.js';
import type { Session } from '../session.js';
import { heartLines } from './heartNote.js';

const stageOf = (id: string) => stages.find(entry => entry.stage.id === id)!.stage;

it('explains hearts in full the first time, then only says what happened', () => {
  const stacks = stageOf('stacks');
  expect(heartLines({ lost: 1, byBlot: true, first: true }, { hearts: 2 }, stacks)).toEqual([
    'A Blot hit you: you lost a heart. 2 left.',
    'With none left, you go back to where the game last saved.',
    'Each lost heart takes a star away, but one star is always yours.',
  ]);
  expect(heartLines({ lost: 2, byBlot: false, first: false }, { hearts: 1 }, stacks)).toEqual(['You lost 2 hearts. 1 left.']);
  // The Margin has no stars to lose.
  expect(heartLines({ lost: 1, byBlot: true, first: true }, { hearts: 2 }, stageOf('margin')).join()).not.toContain('star');
});

it('draws no hearts where nothing can hurt the player', () => {
  const hud = (maxHearts: number) => renderToStaticMarkup(createElement(ObjectiveHud, { objectives: [], hearts: 3, maxHearts }));
  expect(hud(3)).toContain('3 of 3 hearts');
  expect(hud(0)).not.toContain('hearts"');
});

it('says what each star takes, and what lost hearts cost', () => {
  const stacks = stageOf('stacks');
  const clear = (turn: number, hearts: number) => renderToStaticMarkup(createElement(StageClearCard, {
    stage: stacks, details: true, session: { world: { turn, hearts } } as Session, onContinue: () => {}, onReplay: () => {},
  }));
  expect(threeStarRule(stacks)).toBe(`3 stars: ${stacks.parTurns} moves or fewer, no hearts lost`);
  expect(clear(stacks.parTurns, 3)).toContain('That is the fastest way we know.');
  expect(clear(stacks.parTurns - 1, 3)).toContain('That beats the fastest way we knew.');
  expect(clear(stacks.parTurns + 1, 3)).toContain(`2 stars: ${twoStarLimit(stacks.parTurns)} moves or fewer`);
  expect(clear(stacks.parTurns, 2)).toContain('You lost a heart: one star less.');
  expect(clear(stacks.parTurns, 2)).toContain('2 of 3 stars');
  // Already at one star: the heart took nothing.
  expect(clear(99, 2)).not.toContain('You lost');
  expect(clear(99, 2)).not.toMatch(/\bpar\b/i);
});

it('keeps both rules in help', () => {
  const help = renderToStaticMarkup(createElement(HelpHere, { stage: stageOf('stacks'), restartTaught: false }));
  expect(help).toContain('moves or fewer');
  expect(help).toContain('With no hearts left');
});
