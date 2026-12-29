import { StagePicture } from '../scene/StagePicture.js';
import { MenuHeader } from '../ui/MenuHeader.js';
import { useEffect, useRef } from 'react';
import type { StoryContent } from '@escape/story';
import type { SessionStage } from './session.js';
import type { Progress } from './progress.js';
import { isScoredStage } from './stageScoring.js';
import { countText, threeStarRule } from './scoreText.js';

interface StageSelectProps {
  readonly stages: readonly SessionStage[];
  readonly content: StoryContent;
  readonly progress: Progress | null;
  readonly selected: string | null;
  readonly onSelect: (stageId: string) => void;
  /** Moves the choice without playing. */
  readonly onChoose?: (stageId: string) => void;
  readonly onBack: () => void;
}

const PREVIEW_ROWS = 9;
const PREVIEW_COLS = 18;
const STARS = 3;

/** Every stage of the book on one screen: the chosen one on the meadow, the rest as stones under their worlds. */
export function StageSelect({ stages, content, progress, selected, onSelect, onChoose, onBack }: StageSelectProps) {
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => { active.current?.focus(); }, [selected]);
  const reached = (id: string): boolean => id === content.openingStage || id === progress?.stage || Boolean(progress?.entries?.[id]);
  const order = stages.map(item => item.stage.id);
  // Whatever stands before the stage Continue goes to has been cleared.
  const isCleared = (id: string): boolean => Boolean(progress && (progress.story.ending === 'recover' || progress.story.clearedStages.includes(id) || order.indexOf(id) < order.indexOf(progress.stage)));
  const shown = stages.find(item => item.stage.id === selected && reached(item.stage.id));
  const shownBest = shown ? progress?.best?.[shown.stage.id] : undefined;
  return <main className="night-menu stage-select">
    <MenuHeader title="Stages" choose="a stage" enter="play" onBack={onBack} />
    {shown && <section className="night-menu__chosen stage-select__chosen" aria-label="Chosen stage">
      <StagePicture stage={shown.stage} legend={shown.legend} rows={PREVIEW_ROWS} cols={PREVIEW_COLS} className="stage-picture" />
      <div>
        <h2>{shown.stage.title}</h2>
        <p>{shown.stage.goalText}</p>
        {isScoredStage(shown.stage) && <p className="stage-select__best">{shownBest ? `Your best: ${countText(shown.stage, shownBest.turns)}` : 'Not cleared yet'} · {threeStarRule(shown.stage)}</p>}
      </div>
    </section>}
    <div className="stage-select__worlds">
      {content.worlds.slice().sort((left, right) => left.order - right.order).map(world => {
        const listed = world.stages.flatMap(id => stages.filter(item => item.stage.id === id).map(item => item.stage));
        const scored = listed.filter(isScoredStage);
        const stars = scored.reduce((sum, stage) => sum + (progress?.best?.[stage.id]?.stars ?? 0), 0);
        const open = listed.some(stage => reached(stage.id));
        return <section key={world.id} data-locked={!open || undefined} aria-labelledby={`world-${world.id}`}>
          <h3 id={`world-${world.id}`}><span>{world.name}</span>
            <span className="stage-select__score">{!open ? 'Locked' : scored.length > 0 ? `${stars} / ${scored.length * STARS} ★` : ''}</span></h3>
          <ul>{listed.map(stage => <li key={stage.id}><button type="button" disabled={!reached(stage.id)}
            ref={stage.id === selected ? active : undefined} aria-current={stage.id === selected ? 'true' : undefined}
            onClick={() => onSelect(stage.id)} onFocus={() => onChoose?.(stage.id)} onMouseMove={() => onChoose?.(stage.id)}>
            <span>{stage.title}</span>
            {!reached(stage.id) ? <span className="frame-accessible">Locked</span> : <Stars stage={stage} stars={progress?.best?.[stage.id]?.stars} cleared={isCleared(stage.id)} />}
          </button></li>)}</ul>
        </section>;
      })}
    </div>
  </main>;
}

function Stars({ stage, stars, cleared }: { readonly stage: SessionStage['stage']; readonly stars: number | undefined; readonly cleared: boolean }) {
  if (stars === undefined && !cleared) return <span className="stage-select__new">new</span>;
  if (!isScoredStage(stage) || stars === undefined) return <span className="stage-select__score">done</span>;
  return <span className="stage-select__score">
    <span aria-hidden="true">{'★'.repeat(stars)}<span>{'☆'.repeat(STARS - stars)}</span></span>
    <span className="frame-accessible">{`${stars} / ${STARS} stars`}</span>
  </span>;
}
