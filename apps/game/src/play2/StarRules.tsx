import type { Stage } from '@escape/world';
import { twoStarLimit } from './progress.js';
import { countText } from './scoreText.js';
import { scoreUnit, stagePar } from './stageScoring.js';
import { KeyText } from './KeyText.js';

const MOST_STARS = 3;

/** How many moves each number of stars allows, drawn as stars. */
export function StarRules({ stage }: { readonly stage: Stage }) {
  const best = stagePar(stage);
  const good = twoStarLimit(best);
  const rows = [
    { stars: 3, rule: `${countText(stage, best)} or fewer` },
    ...(good > best ? [{ stars: 2, rule: good === best + 1 ? countText(stage, good) : `${best + 1} to ${countText(stage, good)}` }] : []),
    { stars: 1, rule: `${countText(stage, good + 1)} or more` },
  ];
  return <div className="star-rules">
    <ul>{rows.map(({ stars, rule }) => <li key={stars}>
      <span className="star-rules__stars" role="img" aria-label={`${stars} ${stars === 1 ? 'star' : 'stars'}`}>{'★'.repeat(stars)}<span>{'★'.repeat(MOST_STARS - stars)}</span></span>{rule}
    </li>)}</ul>
    {scoreUnit(stage) === 'turns' && <p><KeyText text="A whole command is one move: `3l` counts as one." /></p>}
    {stage.type !== 'text' && <p>Each <span className="star-rules__heart">♥</span> you lose takes one star away. You always keep one.</p>}
  </div>;
}
