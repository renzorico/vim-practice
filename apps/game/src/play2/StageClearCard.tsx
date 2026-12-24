import { keyLabel } from './keyLabel.js';
import { KeyText } from './KeyText.js';
import type { Stage } from '@escape/world';
import type { Session } from './session.js';
import { heartsLost, starsFor, twoStarLimit } from './progress.js';
import { countText, threeStarRule } from './scoreText.js';
import { isScoredStage, solutionCaps } from './feedback.js';
import { scoreUnit, stagePar } from './stageScoring.js';

export function StageClearCard({ session, stage, onContinue, onReplay, practise }: {
  readonly session: Session; readonly stage: Stage;
  readonly onContinue: () => void; readonly onReplay: () => void;
  /** The keys this stage taught, drilled in the Copybook. */
  readonly practise?: { readonly keys: readonly string[]; readonly onPractise: () => void };
}) {
  const unit = scoreUnit(stage);
  const turns = unit === 'keys' ? session.clearedKeys ?? 0 : session.world.turn;
  const par = stagePar(stage);
  const lost = heartsLost(stage, session.world.hearts);
  const stars = starsFor(turns, par, lost);
  // Stars the lost hearts took (one each, never below one star).
  const heartCost = starsFor(turns, par) - stars;
  return <section className="play-panel play-card stage-clear" role="dialog" aria-modal="true" aria-labelledby="clear-title">
    <h2 id="clear-title"><KeyText text={stage.title} /> cleared</h2>
    {isScoredStage(stage) && <><p className="stage-clear__stars" aria-label={`${stars} of 3 stars`}>
      <span aria-hidden="true">{[1, 2, 3].map(star => <svg key={star} viewBox="0 0 24 24"
        className={star > stars ? 'stage-clear__empty' : undefined}>
        <path d="m12 2 3 6.5 7 .9-5.1 5 1.3 7.1L12 18l-6.2 3.5 1.3-7.1-5.1-5 7-.9Z"
          fill={star <= stars ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" />
      </svg>)}</span>
    </p>
    <p>You took {countText(stage, turns)}.</p>
    {heartCost > 0 && <p>You lost {lost === 1 ? 'a heart' : `${lost} hearts`}: {heartCost === 1 ? 'one star' : 'two stars'} less.</p>}
    <ul className="stage-clear__rules" aria-label="How stars work">
      <li>{threeStarRule(stage)}</li>
      <li>2 stars: {countText(stage, twoStarLimit(par))} or fewer</li>
    </ul>
    {turns < par ? <p>That beats the fastest way we knew.</p> : turns === par ? <p>That is the fastest way we know.</p>
      : <div className="stage-clear__route">
        <p>The fastest way we know:</p>
        <div aria-label="The fastest way">{solutionCaps(stage).map((key, index) => <kbd className="learned-key" key={index}>{keyLabel(key)}</kbd>)}</div>
      </div>}</>}
    {!isScoredStage(stage) && unit === 'turns' && <p>{session.world.hearts} of {stage.hearts} hearts left.</p>}
    <div className="stage-clear__actions">
      <button autoFocus onClick={onContinue}><kbd>Enter</kbd> continue</button>
      {practise && <button onClick={practise.onPractise}><kbd>p</kbd> practise {practise.keys.map(key =>
        <kbd className="learned-key" key={key}>{keyLabel(key)}</kbd>)}</button>}
      <button onClick={onReplay}><kbd>r</kbd> replay this stage</button>
    </div>
  </section>;
}
