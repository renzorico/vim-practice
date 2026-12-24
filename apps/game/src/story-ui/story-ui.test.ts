import { describe, expect, it } from 'vitest';
import { advanceSequence, isAdvanceKey, nextIndex, speakerName, startSequence, syncSequence, isWaitingPress } from './advance';
import { heartsText, turnText } from './hud';

describe('isAdvanceKey', () => {
  it('accepts Enter and Space', () => {
    expect(isAdvanceKey('Enter')).toBe(true);
    expect(isAdvanceKey(' ')).toBe(true);
  });
  it('lets every other key through', () => {
    for (const key of ['j', 'Escape', 'Tab', 'ArrowDown']) expect(isAdvanceKey(key)).toBe(false);
  });
});

describe('nextIndex', () => {
  it('moves on', () => {
    expect(nextIndex(0, 3)).toEqual({ index: 1, done: false });
  });
  it('is done after the last item', () => {
    expect(nextIndex(2, 3)).toEqual({ index: 2, done: true });
  });
  it('is done at once for one item', () => {
    expect(nextIndex(0, 1).done).toBe(true);
  });
});

describe('advanceSequence latch', () => {
  const lines = ['a', 'b'];
  it('finishes exactly once, then ignores presses', () => {
    let sequence = startSequence(lines);
    const finishes: boolean[] = [];
    for (let press = 0; press < 5; press += 1) {
      const step = advanceSequence(sequence, lines, lines.length);
      sequence = step.sequence;
      finishes.push(step.finish);
    }
    expect(finishes).toEqual([false, true, false, false, false]);
    expect(sequence.finished).toBe(true);
  });
  it('new content identity unlatches and starts over', () => {
    const first = advanceSequence(advanceSequence(startSequence(lines), lines, 2).sequence, lines, 2).sequence;
    const other = ['c', 'd'];
    const step = advanceSequence(first, other, 2);
    expect(step.finish).toBe(false);
    expect(step.sequence).toEqual({ source: other, index: 1, finished: false });
  });
  it('a one-item sequence finishes on the first press', () => {
    expect(advanceSequence(startSequence(lines), lines, 1).finish).toBe(true);
  });
});

describe('syncSequence', () => {
  const lines = ['a'];
  it('resets the latch when the content becomes null, so the same array can play again', () => {
    const finished = advanceSequence(startSequence(lines), lines, 1).sequence;
    expect(advanceSequence(finished, lines, 1).finish).toBe(false);
    const closed = syncSequence(finished, null);
    expect(advanceSequence(closed, lines, 1).finish).toBe(true);
  });
  it('keeps the latch while the content stays the same non-null value', () => {
    const finished = advanceSequence(startSequence(lines), lines, 1).sequence;
    expect(syncSequence(finished, lines)).toBe(finished);
  });
});

describe('speakerName', () => {
  it('names the cast', () => {
    expect(speakerName({ speaker: 'scribe', text: '' })).toBe('The Scribe');
    expect(speakerName({ speaker: 'dot', text: '' })).toBe('Dot');
  });
  it('uses the line name for an npc', () => {
    expect(speakerName({ speaker: 'npc', name: 'The Lamplighter', text: '' })).toBe('The Lamplighter');
    expect(speakerName({ speaker: 'npc', text: '' })).toBe('');
  });
  it('shows no name for system', () => {
    expect(speakerName({ speaker: 'system', text: '' })).toBe('');
  });
});

describe('hud text', () => {
  it('draws hearts', () => {
    expect(heartsText(2, 3)).toBe('♥♥♡');
  });
  it('clamps hearts', () => {
    expect(heartsText(5, 3)).toBe('♥♥♥');
    expect(heartsText(-1, 2)).toBe('♡♡');
  });
  it('writes the turn', () => {
    expect(turnText(7)).toBe('Turn 7');
    expect(turnText(-2)).toBe('Turn 0');
  });
});

describe('a key pressed while a line waits', () => {
  const press = (key: string, extra = {}) => isWaitingPress({ key, repeat: false, metaKey: false, ctrlKey: false, altKey: false, ...extra });
  it('counts game keys', () => { for (const key of ['h', 'l', '1', '$']) expect(press(key)).toBe(true); });
  it('leaves out the keys that work, held keys and shortcuts', () => {
    for (const key of ['Enter', ' ', '?', ':', 'Shift', 'Escape']) expect(press(key)).toBe(false);
    expect(press('l', { repeat: true })).toBe(false); expect(press('r', { metaKey: true })).toBe(false);
  });
});
