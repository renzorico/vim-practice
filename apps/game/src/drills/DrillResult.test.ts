import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Mastery, RepResult } from '@escape/curriculum';
import { DrillResult, verdict } from './DrillResult.js';

const set = (clean: number, done: number, missed: number): readonly RepResult[] =>
  [...Array<RepResult>(clean).fill('clean'), ...Array<RepResult>(done).fill('done'), ...Array<RepResult>(missed).fill('missed')];
const page = (results: readonly RepResult[], box?: Mastery['box']): string => renderToStaticMarkup(createElement(DrillResult, { results, stage: 'lowlands', box, children: null }));

describe('the end of a set', () => {
  it('says what was missing, and only when something was', () => {
    expect(verdict(set(10, 0, 0), true)).toMatchObject({ title: 'Perfect.', passed: true });
    expect(verdict(set(7, 3, 0), true)).toMatchObject({ title: 'You know this one.', why: 'You solved 10 of 10.', passed: true });
    expect(verdict(set(6, 1, 3), true)).toMatchObject({ why: 'You solved 7 of 10. It takes 8 to pass.', passed: false });
    expect(verdict(set(5, 2, 3), true)).toMatchObject({ why: 'You solved 7 of 10, 5 of them with a star. It takes 8 solved and 6 stars to pass.', passed: false });
    expect(verdict(set(5, 5, 0), true)).toMatchObject({ why: 'You solved 10, but it takes 6 stars to pass. You have 5.', passed: false });
  });
  it('never fails a page of many skills', () => {
    expect(verdict(set(0, 2, 8), false)).toMatchObject({ passed: true, why: 'All of these come back in the next review.' });
    expect(page(set(4, 6, 0))).not.toContain('Mastery');
  });
  it('gives every exercise its mark, and shows the step just won', () => {
    const html = page(set(7, 2, 1), 2);
    expect(html.match(/aria-label="Exercise \d+: /g)).toHaveLength(10);
    expect(html.match(/data-new="true"/g)).toHaveLength(1);
    expect(html).toContain('Mastery 2 of 5');
    expect(html).toContain('One step up. It comes back in 2 days.');
    expect(page(set(1, 2, 7), 2)).not.toContain('data-new="true"');
  });
});
