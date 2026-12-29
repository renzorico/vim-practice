import { KeyFace } from '../ui/KeyFace.js';
import { MenuHeader } from '../ui/MenuHeader.js';
import { isGroupKey, stepInGroups } from '../ui/groupNav.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DRILL_SKILLS, REVIEW_REPS, dueSkills, effectiveBox, JOBS, type DrillSkill, type SkillId } from '@escape/curriculum';
import type { Progress } from '../play2/progress.js';
import { content } from '../play2/content.js';
import { BoxDots } from './DrillScreen.js';
import { focusedButton } from './focusedButton.js';
import type { DrillProgress } from './store.js';
import { WHOLE_JOBS } from './jobs.js';
import './drills.css';

const MAX_BOX = 5;

/**
 * Stages the player has cleared, from every record a save keeps: the story's list, a best score, and any
 * stage before the furthest one reached. Older saves filled only some of these.
 */
export function clearedForCopybook(saved: Progress | null, stageIds: readonly string[], known: readonly string[]): readonly string[] {
  const cleared = new Set([...known, ...(saved?.story.clearedStages ?? []), ...Object.keys(saved?.best ?? {})]);
  const reached = [saved?.stage, ...Object.keys(saved?.entries ?? {})].map(id => (id === undefined ? -1 : stageIds.indexOf(id)));
  const furthest = Math.max(-1, ...reached);
  stageIds.slice(0, Math.max(0, furthest)).forEach(id => cleared.add(id));
  return [...cleared];
}

/** Skills whose teaching stage the player has cleared, in the order the game teaches them. */
export function copybookSkills(clearedStages: readonly string[]): readonly DrillSkill[] {
  return [...DRILL_SKILLS.filter(skill => clearedStages.includes(skill.stage)),
    ...(JOBS.some(job => clearedStages.includes(job.stage)) ? [WHOLE_JOBS] : [])];
}

function boxOf(skill: DrillSkill, progress: DrillProgress, now: string): number {
  const mastery = progress.mastery[skill.id];
  return mastery === undefined ? 0 : effectiveBox(mastery, now);
}

/** The skill to practise next: the weakest, first taught on a tie. */
export function nextSkill(skills: readonly DrillSkill[], progress: DrillProgress, now: string): DrillSkill | undefined {
  return skills.reduce<DrillSkill | undefined>((best, skill) =>
    best === undefined || boxOf(skill, progress, now) < boxOf(best, progress, now) ? skill : best, undefined);
}

/** What a review asks today: the skills that have rested long enough, a page of them at the most. */
export function reviewSkills(skills: readonly DrillSkill[], progress: DrillProgress, now: string): readonly SkillId[] {
  return dueSkills(skills.filter(skill => skill !== WHOLE_JOBS).map(skill => skill.id), progress.mastery, now).slice(0, REVIEW_REPS);
}

/** One word beside the dots: never written, slipping since last time, or kept for good. */
export function skillStatus(skill: DrillSkill, progress: DrillProgress, now: string): string {
  const mastery = progress.mastery[skill.id];
  if (mastery === undefined) return 'new';
  const box = effectiveBox(mastery, now);
  if (box < mastery.box) return 'fading';
  return box >= MAX_BOX ? 'kept' : '';
}

/** The same, in a sentence, for the chosen skill. */
function statusText(skill: DrillSkill, progress: DrillProgress, now: string): string {
  switch (skillStatus(skill, progress, now)) {
    case 'new': return 'You have not practised this yet.';
    case 'fading': return 'It is fading. Practise it again to keep it.';
    case 'kept': return 'You know this one by heart.';
    default: return 'Pass it again to fill the next square.';
  }
}

interface WorldGroup { readonly id: string; readonly name: string; readonly skills: readonly DrillSkill[] }

function groupByWorld(skills: readonly DrillSkill[]): readonly WorldGroup[] {
  const worlds = content.worlds.slice().sort((left, right) => left.order - right.order)
    .map(world => ({ id: world.id, name: world.name, skills: skills.filter(skill => world.stages.includes(skill.stage)) }))
    .filter(group => group.skills.length > 0);
  return skills.includes(WHOLE_JOBS) ? [...worlds, { id: WHOLE_JOBS.id, name: 'Real work', skills: [WHOLE_JOBS] }] : worlds;
}

const COLUMNS = 4;
/** Height of a world's name with the space around it, measured in rows of keys. */
const HEADING_ROWS = 1.2;

/**
 * The worlds set over the columns so that the tallest column is as short as it can be and the page never scrolls:
 * the longest lists are placed first, each in the shortest column. Inside a column, and from left to right, worlds keep their order.
 */
export function copybookColumns(skills: readonly DrillSkill[]): readonly (readonly WorldGroup[])[] {
  const groups = groupByWorld(skills);
  const columns = Array.from({ length: COLUMNS }, (): WorldGroup[] => []);
  const height = (column: readonly WorldGroup[]): number => column.reduce((sum, group) => sum + group.skills.length + HEADING_ROWS, 0);
  for (const group of groups.slice().sort((left, right) => right.skills.length - left.skills.length)) {
    columns.reduce((shortest, column) => height(column) < height(shortest) ? column : shortest).push(group);
  }
  const byWorld = (left: WorldGroup, right: WorldGroup): number => groups.indexOf(left) - groups.indexOf(right);
  return columns.filter(column => column.length > 0).map(column => column.sort(byWorld))
    .sort((left, right) => byWorld(left[0]!, right[0]!));
}

interface CopybookProps {
  readonly skills: readonly DrillSkill[];
  readonly progress: DrillProgress;
  readonly now: string;
  readonly onPlay: (skill: SkillId) => void;
  readonly onReview: (skills: readonly SkillId[]) => void;
  readonly onBack: () => void;
}

/** Every skill the player has met, on one screen: the chosen one on the meadow, the rest under their worlds. */
export function Copybook({ skills, progress, now, onPlay, onReview, onBack }: CopybookProps) {
  const review = useMemo(() => reviewSkills(skills, progress, now), [skills, progress, now]);
  const next = nextSkill(skills, progress, now);
  const columns = useMemo(() => copybookColumns(skills), [skills]);
  const [chosen, setChosen] = useState<SkillId | null>(next?.id ?? null);
  const current = skills.find(skill => skill.id === chosen) ?? skills[0];
  // The chosen key is the focused one, so Enter, the mouse and a screen reader all mean the same key.
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => { active.current?.focus(); }, [current]);
  useEffect(() => {
    const listen = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Escape' || event.key === 'q') { event.preventDefault(); onBack(); }
      else if (event.key === 'r' && !event.repeat && review.length > 0) { event.preventDefault(); onReview(review); }
      else if (isGroupKey(event.key)) {
        event.preventDefault();
        setChosen(stepInGroups(columns.map(column => column.flatMap(group => group.skills)), current ?? null, event.key)?.id ?? null);
      }
      // Another focused button answers Enter itself. A held Enter, as from the title menu, opens nothing.
      else if (event.key === 'Enter' && current && (event.target === active.current || !focusedButton(event))) {
        event.preventDefault();
        if (!event.repeat) onPlay(current.id);
      }
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [columns, current, onPlay, onReview, review, onBack]);

  return <main className="night-menu copybook" aria-label="Copybook">
    <MenuHeader title="The Copybook" choose="a key" enter="practise" onBack={onBack}>
      {skills.length > 0 && <button type="button" disabled={review.length === 0} onClick={() => onReview(review)}>{review.length === 0 ? 'Nothing to review today' : <><kbd>r</kbd> Review {review.length === 1 ? 'one key' : `${review.length} keys`}</>}</button>}
    </MenuHeader>
    {current === undefined
      ? <p className="copybook__empty">The pages are blank. Clear The Margin, and the keys it teaches are written here.</p>
      : <>
        <section className="night-menu__chosen copybook__chosen" aria-label="Chosen key">
          <span className="copybook-keys">{current.keys.map(key => <KeyFace key={key} name={key} />)}</span>
          <div>
            <h2>{current.name}</h2>
            <p>{current === WHOLE_JOBS ? 'One file with several things wrong. No key is named. Mend it your way to fill a square.' : 'Ten short exercises. Do them the shortest way to fill a square.'}</p>
            <p className="copybook__status"><BoxDots box={boxOf(current, progress, now)} /> {statusText(current, progress, now)}{current === next && ' This is the best one to practise now.'}</p>
          </div>
        </section>
        <div className="copybook__worlds">{columns.map(column => <div key={column[0]?.id}>{column.map(group => <section key={group.id} aria-labelledby={`copybook-${group.id}`}>
          <h3 id={`copybook-${group.id}`}>{group.name}</h3>
          <ol>{group.skills.map(skill => <li key={skill.id}>
            <button type="button" ref={skill === current ? active : undefined} aria-current={skill === current ? 'true' : undefined}
              onClick={() => onPlay(skill.id)} onFocus={() => setChosen(skill.id)} onMouseMove={() => setChosen(skill.id)}>
              <span className="copybook-keys">{skill.keys.map(key => <KeyFace key={key} name={key} />)}</span>
              <span className="copybook__name" data-next={skill === next || undefined}>{skill.name}<BoxDots box={boxOf(skill, progress, now)} /></span>
            </button>
          </li>)}</ol>
        </section>)}</div>)}</div>
      </>}
  </main>;
}
