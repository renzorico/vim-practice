import { KeyFace } from '../ui/KeyFace.js';
import { KeyText } from './KeyText.js';
import type { Stage } from '@escape/world';
import type { Session } from './session.js';
import { heartsLost, starsFor, twoStarLimit } from './progress.js';
import { countText, threeStarRule } from './scoreText.js';
import { isScoredStage, solutionCaps } from './feedback.js';
import { scoreUnit, stagePar } from './stageScoring.js';

export function StageClearCard({ session, stage, onContinue, onReplay, practise, details = false, onDetails }: {
  readonly session: Session; readonly stage: Stage;
  readonly onContinue: () => void; readonly onReplay: () => void;
  /** The keys this stage taught, drilled in the Copybook. */
  readonly practise?: { readonly keys: readonly string[]; readonly onPractise: () => void };
  /** The star rules and the fastest way, which most players never need. */
  readonly details?: boolean;
  readonly onDetails?: () => void;
}) {
  const unit = scoreUnit(stage);
  const scored = isScoredStage(stage);
  const turns = unit === 'keys' ? session.clearedKeys ?? 0 : session.world.turn;
  const par = stagePar(stage);
  const lost = heartsLost(stage, session.world.hearts);
  const stars = starsFor(turns, par, lost);
  // Stars the lost hearts took (one each, never below one star).
  const heartCost = starsFor(turns, par) - stars;
  return <section className="play-panel play-card stage-clear" role="dialog" aria-modal="true" aria-labelledby="clear-title">
    <h2 id="clear-title"><KeyText text={stage.title} /> cleared</h2>
    {scored && <><p className="stage-clear__stars" aria-label={`${stars} of 3 stars`}>
      <span aria-hidden="true">{[1, 2, 3].map(star => <svg key={star} viewBox="0 0 24 24"
        className={star > stars ? 'stage-clear__empty' : undefined}>
        <path d="m12 2 3 6.5 7 .9-5.1 5 1.3 7.1L12 18l-6.2 3.5 1.3-7.1-5.1-5 7-.9Z"
          fill={star <= stars ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" />
      </svg>)}</span>
    </p>
    <p className="stage-clear__result">You took {countText(stage, turns)}.{turns < par ? ' That beats the fastest way we knew.' : turns === par ? ' That is the fastest way we know.' : ''}</p>
    {stars < 3 && !details && <p className="stage-clear__result stage-clear__next">{threeStarRule(stage)}</p>}
    {heartCost > 0 && <p className="stage-clear__result">You lost {lost === 1 ? 'a heart' : `${lost} hearts`}: {heartCost === 1 ? 'one star' : 'two stars'} less.</p>}</>}
    {!scored && unit === 'turns' && <p className="stage-clear__result">{session.world.hearts} of {stage.hearts} hearts left.</p>}
    {scored && details && <div className="stage-clear__details">
      <ul className="stage-clear__rules" aria-label="How stars work">
        <li>{threeStarRule(stage)}</li>
        <li>2 stars: {countText(stage, twoStarLimit(par))} or fewer</li>
      </ul>
      {turns > par && <div className="stage-clear__route">
        <p>The fastest way we know:</p>
        <div aria-label="The fastest way">{solutionCaps(stage).map((key, index) => <KeyFace className="learned-key" key={index} name={key} />)}</div>
      </div>}
    </div>}
    <div className="stage-clear__actions">
      <button className="stage-clear__continue" autoFocus onClick={onContinue}><kbd>Enter</kbd> <span>continue</span></button>
      {practise && <button onClick={practise.onPractise}><kbd>p</kbd> <span>practise</span> <span className="stage-clear__taught">{practise.keys.map(key =>
        <KeyFace key={key} name={key} />)}</span></button>}
      <button onClick={onReplay}><kbd>r</kbd> <span>replay this stage</span></button>
      {scored && onDetails && <button aria-expanded={details} onClick={onDetails}><kbd>d</kbd> <span>{details ? 'hide details' : turns > par ? 'see a faster way' : 'how stars work'}</span></button>}
    </div>
  </section>;
}
