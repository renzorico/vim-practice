import { Prologue } from './prologue/Prologue.js';
import { CurrentWorld } from './prologue/WorldMap.js';
import { clearSeenKeys, keepSeenKeysInMemory } from './play2/notebook/seen.js';
import { AboutMenu } from './title/AboutMenu.js';
import { TitleMenu, type TitleChoice } from './title/TitleMenu.js';
import { TitleScene } from './title/TitleScene.js';
import { bannerBrowserKey, WorldBanner, useWorldBanner } from './scene/WorldBanner.js';
import { HelpHere } from './play2/help/HelpHere.js';
import { helpKeyFor } from './play2/help/helpKey.js';
import { HelpOverlay } from './play2/help/HelpOverlay.js';
import { learnedReference } from './play2/help/learned.js';
import { routeHelpCommand } from './play2/help/command.js';
import { useMusic } from './audio/useMusic.js';
import { SoundModeContext } from './audio/settings.js';
import { useSound } from './audio/hooks.js';
import { SoundButton } from './audio/SoundButton.js';
import { useScriptStamp } from './play2/useScriptStamp.js';
import { GameMenu } from './play2/menu/GameMenu.js';
import { openTab, reportUrl } from './about.js';
import { track } from './analytics/track.js';
import { usePlayLog } from './analytics/usePlayLog.js';
import { SaveMenu } from './play2/menu/SaveMenu.js';
import { readStepNumbers, saveStepNumbers } from './play2/menu/stepNumbers.js';
import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { createEngine, type Key } from '@escape/engine';
import { createWorldSim } from '@escape/world';
import { createStoryEngine } from '@escape/story';
import { modalOpen, shouldLeaveToBrowser } from './input/capture.js';
import { useKeyCapture } from './input/useKeyCapture.js';
import { content, legend, stage, stages } from './play2/content.js';
import { createSession, type Session } from './play2/session.js';

import { stageStart, trialStorage } from './play2/trial.js';
import { PROGRESS_KEY, clearProgressTo, endingProgress, readProgress, saveProgress, updateProgress, type Progress } from './play2/progress.js';
import { isScoredStage } from './play2/feedback.js';
import { currentObjectives } from './play2/currentQuest.js';
import type { FinishPicture } from './finale/FinaleScene.js';
import { DraftSheet } from './play2/draft/DraftSheet.js';
import { draftFor, type Draft } from './play2/draft/drafts.js';
import { clearPractised, readPractised } from './play2/draft/practised.js';
import { StageSelect } from './play2/StageSelect.js';
import { useWorldLook } from './ui/worldLook.js';
import { isGroupKey, stepInGroups } from './ui/groupNav.js';
import { PlayScreen } from './play2/PlayScreen.js';
import { REVIEW_SET, applyMixedResults, buildReviewSet, drillSkillsForStage, type SkillId } from '@escape/curriculum';
import { DrillScreen, type MixedSet } from './drills/DrillScreen.js';
import { JobScreen } from './drills/JobScreen.js';
import { WHOLE_JOBS } from './drills/jobs.js';
import { Copybook, clearedForCopybook, copybookSkills } from './drills/Copybook.js';
import { TodayScreen } from './drills/TodayScreen.js';
import { dailyPage, daysInARow, localDate, readDaily, saveDaily, type DailyRecord } from './drills/daily.js';
import { nextSeed, readDrills, saveDrills, type DrillProgress } from './drills/store.js';
import './ui/fonts.css';
import './ui/tokens.css';
import './ui/keys.css';
import './ui/night.css';
import './story-ui/story-ui.css';
import './play2/play.css';

const storyEngine = createStoryEngine();
const controller = createSession({ sim: createWorldSim(createEngine()), storyEngine, stage, legend, content, stages });

const trial = import.meta.env.DEV && typeof window !== 'undefined' ? trialStorage(window.location?.search ?? '', stageStart) : null;
if (trial) keepSeenKeysInMemory();
const storage = () => trial ?? window.localStorage;
const nowIso = (): string => new Date().toISOString();
type TitleRow = 'continue' | 'today' | 'stages' | 'copybook' | 'intro' | 'new' | 'save' | 'sound' | 'about';
/**
 * The rows of the title, top to bottom: play on, practise, look back, then the machine. New game leads until there is
 * a game to continue or one finished; then it stands lower, away from a stray Enter. A row with nothing behind it yet is left out.
 */
function titleRows(state: { readonly canContinue: boolean; readonly finished: boolean; readonly hasPage: boolean }): readonly TitleRow[] {
  const played = state.canContinue || state.finished;
  return [...(state.canContinue ? ['continue' as const] : []), ...(played ? [] : ['new' as const]), ...(state.hasPage ? ['today' as const] : []),
    'stages', 'copybook', 'intro', ...(played ? ['new' as const] : []), 'save', 'sound', 'about'];
}
type SaveTrouble = 'refused' | 'elsewhere';
const SAVE_TROUBLE: Readonly<Record<SaveTrouble, string>> = {
  refused: 'Your progress is not being saved: this browser refuses to keep it. Private windows often do.',
  elsewhere: 'The game went on in another tab, so this one no longer saves. Reload the page to go on from there.',
};
interface Practice { readonly skills: readonly SkillId[]; readonly from: 'clear' | 'copybook'; /** One exercise of each, in place of ten. */ readonly review?: boolean }
/** One exercise for each skill that is due; each counts for its own skill. */
function reviewOf(skills: readonly SkillId[], progress: DrillProgress, onProgress: (progress: DrillProgress) => void): MixedSet {
  const seed = nextSeed(progress, REVIEW_SET);
  return { name: 'Review', kicker: 'What you know, before it fades', build: () => buildReviewSet(skills, seed),
    onFinish: (results, set) => onProgress({ seeds: { ...progress.seeds, [REVIEW_SET]: seed + 1 }, mastery: applyMixedResults(progress.mastery, set.reps, results, nowIso()) }) };
}
const scoredStages = stages.filter(({ stage }) => isScoredStage(stage));
const stageIds = stages.map(item => item.stage.id);
type Action = Key | { readonly type: 'new'; readonly best: Progress['best'] } | { readonly type: 'continue'; readonly progress: Progress } | { readonly type: 'stage'; readonly progress: Progress };
function reduce(session: Session, action: Action): Session {
  if (typeof action === 'string') return controller.reduce(session, action);
  if (action.type === 'continue') return controller.resume(action.progress);
  if (action.type === 'stage') {
    const replay = controller.startAt(action.progress.stage, action.progress.story);
    return { ...replay, stageEntry: { ...replay.stageEntry, ...(action.progress.best ? { best: action.progress.best } : {}) } };
  }
  const fresh = controller.init();
  return action.best ? { ...fresh, stageEntry: { ...fresh.stageEntry, best: action.best } } : fresh;
}
export function App() {
  const [helpOpen, setHelpOpen] = useState(false);
  /** The written exercise between a clear card and what comes after it. */
  const [draft, setDraft] = useState<Draft | null>(null);
  const finishPicture = useRef<FinishPicture | null>(null);
  /** A blow of the last battle is being shown: keys wait for it. */
  const busy = useRef(false);
  const [helpCommand, setHelpCommand] = useState<string | null>(null);
  // A held q or Esc keeps repeating after the overlay closes; swallow those repeats until the next real press.
  const swallowRepeats = useRef(false);
  const openHelp = useCallback(() => { setHelpCommand(null); setHelpOpen(true); }, []);
  const closeHelp = useCallback(() => { swallowRepeats.current = true; setHelpOpen(false); }, []);
  const [menuOpen, setMenuOpen] = useState(false);
  const openMenu = useCallback(() => { setHelpCommand(null); setMenuOpen(true); }, []);
  const closeMenu = useCallback(() => { swallowRepeats.current = true; setMenuOpen(false); }, []);
  const [stepNumbers, setStepNumbers] = useState(() => readStepNumbers(storage));
  const toggleStepNumbers = useCallback(() => { saveStepNumbers(!stepNumbers, storage); setStepNumbers(!stepNumbers); }, [stepNumbers]);
  const [clearDetails, setClearDetails] = useState(false);
  const toggleClearDetails = useCallback(() => setClearDetails(shown => !shown), []);
  const [clearedSince, setClearedSince] = useState<readonly string[]>([]);
  const [started, setStarted] = useState(false);
  const [intro, setIntro] = useState<'new' | 'title' | null>(null);
  const [introRun, setIntroRun] = useState(0);
  const [showSource, setShowSource] = useState(false);
  const [saved, setSaved] = useState(() => readProgress(storage, stageIds));
  const [saveTrouble, setSaveTrouble] = useState<SaveTrouble | null>(null);
  const [hintRequests, setHintRequests] = useState(0);
  const [choice, setChoice] = useState(0);
  const [selecting, setSelecting] = useState(false);
  const [selectedStage, setSelectedStage] = useState<string | null>(null);
  const [replayStage, setReplayStage] = useState<string | null>(null);
  const [session, dispatch] = useReducer(reduce, undefined, () => controller.init());
  const [drillProgress, setDrillProgress] = useState(() => readDrills(storage));
  const updateDrills = useCallback((progress: DrillProgress) => { setDrillProgress(progress); saveDrills(storage, progress); }, []);
  const [practice, setPractice] = useState<Practice | null>(null);
  const [copybookOpen, setCopybookOpen] = useState(false);
  const [todayOpen, setTodayOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [daily, setDaily] = useState(() => readDaily(storage));
  const updateDaily = useCallback((record: DailyRecord) => {
    setDaily(saveDaily(storage, record));
    const done = record[localDate(new Date())];
    if (done) track('today_finished', { world: done.world, right: done.results.filter(result => result !== 'missed').length, of: done.results.length, seconds: done.seconds });
  }, []);
  const drilling = practice !== null || copybookOpen || todayOpen;
  const stageDrills = drillSkillsForStage(session.world.stage);
  const currentWorld = stages.find(item => item.stage.id === session.world.stage)?.stage.world ?? 'margin';
  // The intro tells of The Margin. Then: the stage being chosen, else the one being played, else the one a saved game stands in.
  const lookStage = intro ? 'margin' : selecting ? selectedStage : started ? session.world.stage : saved?.stage;
  useWorldLook(stages.find(item => item.stage.id === lookStage)?.stage.world ?? 'margin');
  const banner = useWorldBanner(currentWorld, started);
  const sound = useSound(session, started);
  const scriptStamp = useScriptStamp(session);
  const ending = !session.clearCard && session.queue[0]?.type === 'ending' ? session.queue[0].ending : null;
  useMusic({ screen: intro ? 'opening' : selecting ? 'stages' : !started ? 'title' : ending ? 'ending' : 'stage',
    challenge: { world: session.world, stage: stages.find(item => item.stage.id === session.world.stage)?.stage ?? stage, story: session.story, content },
    world: currentWorld, text: stages.find(item => item.stage.id === session.world.stage)?.stage.type === 'text',
    dead: session.world.status === 'dead', cleared: session.world.status === 'cleared', overlay: !!banner.visible || helpOpen || !!session.clearCard || !!session.queue.length || scriptStamp }, sound.mode);
  const canContinue = saved !== null && saved.story.ending !== 'recover';
  const finished = saved?.story.ending === 'recover';
  usePlayLog({ session, started, replay: replayStage !== null, hintRequests,
    screen: intro ? 'intro' : helpOpen ? 'help' : menuOpen ? 'menu' : draft ? 'written exercise' : practice ? 'practice' : copybookOpen ? 'copybook'
      : todayOpen ? 'today' : aboutOpen ? 'about' : saveOpen ? 'your save' : selecting ? 'stages' : null });
  useEffect(() => { track('game_opened', { saved_stage: saved?.stage ?? null, finished: saved?.story.ending === 'recover' }); }, []); // Once, with the save as it was found.
  const cleared = clearedForCopybook(saved, stageIds, [...clearedSince, ...session.story.clearedStages]);
  const page = dailyPage(cleared);
  const rows = titleRows({ canContinue, finished, hasPage: page !== null });
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const newGameLast = canContinue || finished;
  const today = localDate(new Date());
  const terminal = session.world.status === 'cleared' && !session.clearCard && session.queue.length === 0;
  const watchIntro = useCallback(() => { setIntroRun(value => value + 1); setIntro('title'); }, []);
  const choose = useCallback((continueGame: boolean) => {
    if (!continueGame) { setIntroRun(value => value + 1); setIntro('new'); return; }
    if (!saved || !canContinue) return;
    dispatch({ type: 'continue', progress: saved });
    setReplayStage(null);
    setShowSource(false);
    setStarted(true);
  }, [saved, canContinue]);
  const finishIntro = useCallback(() => {
    swallowRepeats.current = true;
    setIntro(null);
    if (intro !== 'new') return;
    banner.reset();
    clearSeenKeys(); clearPractised(); setDraft(null); dispatch({ type: 'new', best: saved?.best });
    // The story starts over; the stages already reached stay open in the Stages menu, as the stars do.
    setSaved(saved?.entries ? { stage: content.openingStage, story: controller.init().story, entries: saved.entries, ...(saved.best ? { best: saved.best } : {}) } : null);
    setClearedSince([]); setReplayStage(null); setShowSource(false); setStarted(true);
  }, [intro, saved, banner.reset]);
  const openStages = useCallback(() => {
    setSelectedStage(saved?.stage ?? content.openingStage);
    setSelecting(true);
  }, [saved]);
  const backToTitle = useCallback(() => { setSelecting(false); setChoice(rowsRef.current.indexOf('stages')); }, []);
  const playStage = useCallback((id: string) => {
    const continues = saved?.stage === id && saved.story.ending === null;
    const story = saved?.entries?.[id] ?? (id === content.openingStage ? controller.init().story : undefined);
    if (!continues && !story) return;
    if (continues) dispatch({ type: 'continue', progress: saved });
    else if (story) {
      const progress = { stage: id, story: { ...story, learnedSkills: saved?.story.learnedSkills ?? story.learnedSkills },
        ...(saved?.best ? { best: saved.best } : {}) };
      dispatch({ type: 'stage', progress });
    }
    setReplayStage(saved && !continues ? id : null);
    setSelecting(false); setShowSource(false); setStarted(true);
  }, [saved]);
  const chooseRow = useCallback((row: TitleRow | undefined) => {
    switch (row) {
      case 'continue': choose(true); break;
      case 'new': choose(false); break;
      case 'today': setTodayOpen(true); break;
      case 'stages': openStages(); break;
      case 'copybook': setCopybookOpen(true); break;
      case 'intro': watchIntro(); break;
      case 'save': setSaveOpen(true); break;
      case 'sound': sound.toggle(); break;
      case 'about': setAboutOpen(true); break;
      default: break;
    }
  }, [choose, openStages, watchIntro, sound.toggle]);
  const askHint = useCallback(() => setHintRequests(count => count + 1), []);
  const leaveReplay = useCallback((stage: string) => {
    setStarted(false); setSelecting(true); setSelectedStage(stage); setReplayStage(null);
  }, []);
  const closeDraft = useCallback(() => {
    setDraft(null);
    if (replayStage) leaveReplay(replayStage); else dispatch('<CR>');
  }, [replayStage, leaveReplay]);
  const onKey = useCallback((key: Key) => {
    if (!started || intro || helpOpen || menuOpen || banner.visible || draft) return;
    if (scriptStamp || busy.current) return;
    if ((key === '<CR>' || key === '<Space>' || key === ' ') && finishPicture.current?.()) return;
    const active = session.world.script?.engine ?? session.world.engine;
    if (helpCommand !== null || (key === ':' && active.mode === 'normal' && active.pendingKeys.length === 0)) {
      const routed = routeHelpCommand(helpCommand, key);
      setHelpCommand(routed.pending);
      if (routed.open === 'help') openHelp();
      else if (routed.open === 'hint') askHint();
      else if (routed.open === 'menu') openMenu();
      else for (const forwarded of routed.forward) dispatch(forwarded);
      return;
    }
    if (session.clearCard && key === 'p' && stageDrills.length > 0) {
      setPractice({ skills: stageDrills.map(skill => skill.id), from: 'clear' }); return;
    }
    if (session.clearCard && key === 'd') { toggleClearDetails(); return; }
    if (session.clearCard && key === '<CR>') {
      const exercise = draftFor(session.world.stage);
      if (exercise && !readPractised().has(exercise.stage)) { setDraft(exercise); return; }
    }
    if (replayStage && session.clearCard && key === '<CR>') {
      leaveReplay(replayStage); return;
    }
    if (key === '?' && active.mode === 'normal' && active.pendingKeys.length === 0
      && helpKeyFor(stages.find(item => item.stage.id === session.world.stage)?.stage ?? stage) === '?') { openHelp(); return; }
    if (key === '<Tab>') { setShowSource(true); return; }
    if ((terminal || ending === 'recover') && key === '<CR>') { setStarted(false); setChoice(0); return; }
    dispatch(key);
  }, [started, intro, terminal, ending, scriptStamp, replayStage, session.clearCard, session.world, helpCommand, helpOpen, openHelp, menuOpen, openMenu, toggleClearDetails, banner.visible, draft, leaveReplay, stageDrills]);
  /** As Continue does: the stage from its beginning, with the stars and learned keys kept. */
  const restartStage = useCallback(() => {
    const { stage: id, story, best } = session.stageEntry;
    dispatch({ type: 'continue', progress: { stage: id, story: { ...story, learnedSkills: session.story.learnedSkills },
      ...(best ? { best } : {}) } });
    closeMenu();
  }, [session.stageEntry, session.story.learnedSkills, closeMenu]);
  const leaveToTitle = useCallback(() => { closeMenu(); setReplayStage(null); setShowSource(false); setStarted(false); setChoice(0); }, [closeMenu]);
  const replay = useCallback(() => onKey('r'), [onKey]);
  const advance = useCallback(() => onKey('<CR>'), [onKey]);
  useKeyCapture({ onKey, onHint: openHelp, captureTab: true,
    enabled: started && !intro && !drilling && !helpOpen && !menuOpen && !banner.visible && !draft && (session.world.status !== 'dead' || helpCommand !== null) });
  useEffect(() => {
    const wake = (event: KeyboardEvent): void => {
      if (intro || drilling) return; // The prologue, drill and Copybook screens own the keyboard.
      if (started && banner.visible && bannerBrowserKey(event)) return;
      if (started && banner.dismiss(event)) {
        swallowRepeats.current = true;
        event.preventDefault(); event.stopImmediatePropagation(); return;
      }
      if (!event.repeat) swallowRepeats.current = false;
      else if (swallowRepeats.current) { event.preventDefault(); event.stopImmediatePropagation(); return; }
      if (helpOpen || menuOpen || saveOpen || aboutOpen || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'F1') { event.preventDefault(); event.stopImmediatePropagation(); openHelp(); return; }
      if (selecting) {
        if (isGroupKey(event.key) || ['Enter', 'Escape', 'q'].includes(event.key)) {
          const target = event.target instanceof HTMLElement ? event.target : null;
          if (target && shouldLeaveToBrowser(event.key, target, true) && event.key !== 'Escape') return;
          event.preventDefault(); event.stopImmediatePropagation();
          if (event.repeat && event.key === 'Enter') return;
          if (event.key === 'Escape' || event.key === 'q') backToTitle();
          else if (event.key === 'Enter' && selectedStage) playStage(selectedStage);
          else if (isGroupKey(event.key)) {
            const reached = (id: string): boolean => id === content.openingStage || id === saved?.stage || Boolean(saved?.entries?.[id]);
            const worlds = content.worlds.slice().sort((left, right) => left.order - right.order).map(world => world.stages.filter(reached));
            setSelectedStage(stepInGroups(worlds, selectedStage, event.key) ?? null);
          }
        }
        return;
      }
      const target = event.target instanceof HTMLElement ? event.target : null;
      const browserKey = shouldLeaveToBrowser(event.key, target, true);
      const arrow = !started && !browserKey ? { ArrowDown: 'j', ArrowUp: 'k' }[event.key] : undefined;
      const wakeKey = !browserKey && ([...event.key].length === 1 || event.key === 'Enter' || arrow !== undefined);
      const blockedRepeat = event.repeat && (event.key === 'Enter' || event.key === ' '
        || session.world.status === 'dead' || terminal);
      if (blockedRepeat && wakeKey) {
        event.preventDefault(); event.stopImmediatePropagation(); return;
      }
      if ((!started || session.world.status === 'dead') && wakeKey) {
        event.preventDefault(); event.stopImmediatePropagation();
        if (!started) {
          if (event.key === 'j' || arrow === 'j') setChoice(value => Math.min(rowsRef.current.length - 1, value + 1));
          else if (event.key === 'k' || arrow === 'k') setChoice(value => Math.max(0, value - 1));
          else if (event.key === 'Enter') chooseRow(rowsRef.current[choice]);
        } else if (event.key === ':' || helpCommand !== null) onKey(event.key === 'Enter' ? '<CR>' : event.key);
        else dispatch(event.key === 'Enter' ? '<CR>' : event.key);
      } else if (started && event.key === 'Tab' && !browserKey && !modalOpen()) {
        event.preventDefault(); event.stopImmediatePropagation(); setShowSource(true);
      }
    };
    window.addEventListener('keydown', wake, true);
    return () => window.removeEventListener('keydown', wake, true);
  }, [intro, started, session.world.status, terminal, saved, choice, chooseRow, selecting, selectedStage, playStage, backToTitle, helpOpen, menuOpen, saveOpen, aboutOpen, openHelp, helpCommand, onKey, banner.dismiss, banner.visible, drilling]);
  useEffect(() => {
    if (!started) return;
    const entry = replayStage ? session.stageEntry : endingProgress(session.stageEntry, session.story);
    // Playing a stage again from its clear card: Continue already points past it and stays there.
    const again = saved !== null && entry.stage === session.world.stage && stageIds.indexOf(entry.stage) < stageIds.indexOf(saved.stage);
    const next = controller.nextEntry(session);
    const progress = next ? clearProgressTo(saved, entry, next, replayStage !== null)
      : updateProgress(saved, entry, replayStage !== null || again);
    if (saved === progress || (saved?.story === progress.story && saved?.stage === progress.stage && saved?.best === progress.best && saved?.entries === progress.entries)) return;
    // Another tab has gone on: writing here would put an older game over it.
    if (saveTrouble === 'elsewhere') return;
    setSaveTrouble(saveProgress(storage, progress) ? null : 'refused');
    setSaved(progress);
  }, [started, session, saved, ending, replayStage, saveTrouble]);
  useEffect(() => {
    const written = (event: StorageEvent): void => {
      if (event.key !== PROGRESS_KEY) return;
      // The tab in use is the one that keeps the save: two that saved at once must not both stop.
      if (started && document.hasFocus()) return;
      if (started) setSaveTrouble('elsewhere'); else setSaved(readProgress(storage, stageIds));
    };
    window.addEventListener('storage', written);
    return () => window.removeEventListener('storage', written);
  }, [started]);
  useEffect(() => { if (!started) setHelpCommand(null); }, [started]);
  useEffect(() => { if (!session.clearCard) setClearDetails(false); }, [session.clearCard]);
  useEffect(() => {
    const cleared = session.story.clearedStages;
    setClearedSince(known => cleared.every(id => known.includes(id)) ? known : [...new Set([...known, ...cleared])]);
  }, [session.story.clearedStages]);
  useEffect(() => {
    const release = (event: KeyboardEvent): void => {
      if (event.key === 'Tab') { event.preventDefault(); setShowSource(false); }
    };
    const blur = (): void => setShowSource(false);
    window.addEventListener('keyup', release);
    window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keyup', release); window.removeEventListener('blur', blur); };
  }, []);
  const helpStory = started ? session.story : saved?.story ?? session.story;
  const reference = helpOpen ? learnedReference(helpStory, started ? session.world.stage : saved?.stage ?? content.openingStage) : null;
  const helpStage = stages.find(item => item.stage.id === session.world.stage)?.stage;
  const withHelp = (view: ReactNode): ReactNode => <SoundModeContext.Provider value={sound.mode}>
    <div hidden={helpOpen}>{view}</div>
    {saveTrouble && started && <p className="save-trouble" role="alert">{SAVE_TROUBLE[saveTrouble]}</p>}
    {reference && <HelpOverlay {...reference} onClose={closeHelp}
      here={started && helpStage ? <HelpHere stage={helpStage} restartTaught={Boolean(session.story.flags['quarry.knows-x']) || !['margin', 'lowlands', 'quarry'].includes(helpStage.world)}
        sound={<SoundButton enabled={sound.enabled} onToggle={sound.toggle} />} /> : null} />}
  </SoundModeContext.Provider>;
  if (intro) return <Prologue key={introRun} onComplete={finishIntro} soundEnabled={sound.enabled} />;
  const leavePractice = (): void => { if (practice?.from === 'copybook') setCopybookOpen(true); setPractice(null); };
  const drillScreen = practice && (practice.skills[0] === WHOLE_JOBS.id ? <JobScreen clearedStages={cleared} progress={drillProgress} onProgress={updateDrills} now={nowIso} onExit={leavePractice} /> : <DrillScreen skills={practice.skills} progress={drillProgress} onProgress={updateDrills} now={nowIso}
    exitLabel={practice.from === 'clear' ? 'Back to the stage' : 'Back to the Copybook'}
    onExit={leavePractice} />);
  if (todayOpen && page) return <TodayScreen page={page} date={today} record={daily} onRecord={updateDaily} progress={drillProgress} onProgress={updateDrills}
    now={nowIso} link={window.location.origin + window.location.pathname} onExit={() => setTodayOpen(false)} />;
  if (practice?.review) return <DrillScreen skills={[]} progress={drillProgress} onProgress={updateDrills} now={nowIso} exitLabel="Back to the Copybook" onExit={leavePractice}
    mixed={reviewOf(practice.skills, drillProgress, updateDrills)} />;
  if (copybookOpen) return <Copybook skills={copybookSkills(cleared)} progress={drillProgress} now={nowIso()}
    onReview={skills => { setCopybookOpen(false); setPractice({ skills, from: 'copybook', review: true }); }}
    onPlay={skill => { setCopybookOpen(false); setPractice({ skills: [skill], from: 'copybook' }); }} onBack={() => setCopybookOpen(false)} />;
  if (practice?.from === 'copybook') return drillScreen;
  if (selecting) return withHelp(<StageSelect stages={stages} content={content} progress={saved} selected={selectedStage} onSelect={playStage} onChoose={setSelectedStage} onBack={backToTitle} />);
  const earned = scoredStages.reduce((sum, { stage }) => sum + (saved?.best?.[stage.id]?.stars ?? 0), 0);
  const row = daysInARow(daily, today);
  const titleChoice: Readonly<Record<TitleRow, Omit<TitleChoice, 'onChoose'>>> = {
    continue: { label: 'Continue', note: stages.find(({ stage }) => stage.id === saved?.stage)?.stage.title ?? '' },
    new: { label: 'New game', note: newGameLast ? 'from the first page' : 'start here' },
    today: { label: "Today's page", note: daily[today] ? (row > 1 ? `done, ${row} days in a row` : 'done') : row > 0 ? `day ${row + 1} in a row` : 'five exercises' },
    stages: { label: 'Stages', note: earned > 0 ? `${earned} of ${scoredStages.length * 3} stars` : 'more open as you play' },
    copybook: { label: 'Copybook', note: 'practise your keys' },
    intro: { label: 'Intro', note: 'how it began' },
    save: { label: 'Your save', note: saved ? 'keep it as a file' : 'load a file' },
    sound: { label: 'Sound', note: sound.enabled ? sound.mode : 'off', sound: true },
    about: { label: 'About', note: 'credits, privacy, report a problem' },
  };
  if (!started) return withHelp(<main className="play-title">
    <TitleScene saved={finished} />
    <div className="play-title__menu">
      <h1>UNSAVED</h1>
      {finished ? <p className="play-title__pitch"><b>You took the world back.</b> Now keep your Vim sharp.</p>
        : <p className="play-title__pitch"><b>Something is deleting the world.</b> Learn <strong>Vim</strong>, and take it back.</p>}
      <TitleMenu selected={choice} choices={rows.map(id => ({ ...titleChoice[id], onChoose: () => chooseRow(id) }))} />
      <p className="play-menu-touch">You play this with a keyboard: every key is a Vim key. Open it on a computer.</p>
    </div>
    {aboutOpen && <AboutMenu onClose={() => { swallowRepeats.current = true; setAboutOpen(false); }} />}
    {saveOpen && <SaveMenu storage={storage} stageIds={stageIds} hasGame={saved !== null} date={today} onClose={() => { swallowRepeats.current = true; setSaveOpen(false); }}
      titleOf={id => stages.find(({ stage }) => stage.id === id)?.stage.title ?? id} onLoaded={() => window.location.reload()} />}
  </main>);
  const current = stages.find(item => item.stage.id === session.world.stage);
  if (!current) throw new Error(`Missing stage ${session.world.stage}`);
  // Replays run on the story from before the clear, so remember what this game has cleared since.
  const clearedStages = cleared;
  return withHelp(<CurrentWorld.Provider value={currentWorld}>
    {drillScreen}
    {banner.visible && <WorldBanner world={banner.visible} stage={current.stage} legend={current.legend} onDismiss={() => { banner.dismiss(); }} />}
    {/* While a drill or the written exercise is open, the game under it is inert: no focus, no clicks, no native Enter on its buttons. */}
    <div className="play-behind" {...(draft || practice || menuOpen ? { inert: '' } : {})}>
    <PlayScreen finishPicture={finishPicture} busy={busy} covered={!!banner.visible} clearedStages={clearedStages} helpOpen={helpOpen} session={session} stage={current.stage} legend={current.legend} content={content}
    onOpenHelp={openHelp} onOpenMenu={openMenu} stepNumbers={stepNumbers} clearDetails={clearDetails} onClearDetails={toggleClearDetails} hintRequests={hintRequests} onAskHint={askHint} helpCommand={helpCommand} objectives={currentObjectives(content, session.story)} showSource={showSource} scriptStamp={scriptStamp} onAdvance={advance} onReplay={replay}
    practiseKeys={stageDrills.flatMap(skill => skill.keys)} onPractise={() => onKey('p')} /></div>
    {draft && <DraftSheet key={draft.stage} draft={draft} suspended={helpOpen} onClose={closeDraft} onOpenHelp={openHelp} />}
    {menuOpen && !helpOpen && <GameMenu stageTitle={current.stage.title} sound={sound.mode} stepNumbers={stepNumbers} onClose={closeMenu} onRestart={restartStage}
      onSound={sound.toggle} onStepNumbers={toggleStepNumbers} onHelp={openHelp} onReport={() => openTab(reportUrl({ stage: current.stage.title }))} onTitle={leaveToTitle} />}</CurrentWorld.Provider>);
}
