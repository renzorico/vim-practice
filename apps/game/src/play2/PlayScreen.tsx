import { KeyText } from './KeyText.js';
import { activeGuide } from './guides.js';
import { useNotebookDucking } from './notebook/musicDucking.js';
import { Notebook } from './notebook/Notebook.js';
import { useNotebook } from './notebook/useNotebook.js';
import { pendingPrompt } from './showcmd.js';
import { stageCommands } from './session.js';
import { helpKeyFor } from './help/helpKey.js';
import { useStarChimes } from '../audio/hooks.js';
import { heartsLost, starsFor } from './progress.js';
import { objectiveTarget } from './objectiveTarget.js';
import { signsFor } from './stageGuides.js';
import { currentQuest } from './currentQuest.js';
import { useKnownKeys } from './useKnownKeys.js';
import { trailLine } from '../prologue/data.js';
import { useMotionUses } from './useMotionUses.js';
import { useMemo, useRef, useState, type MutableRefObject } from 'react';
import { StatusLine } from './frame/StatusLine.js';
import { ActionToast } from './frame/ActionToast.js';
import { DialoguePlacement } from './frame/DialoguePlacement.js';
import { TitleScene } from '../title/TitleScene.js';
import { useHeartNote } from './hearts/heartNote.js';
import { HintSlip } from './hints/HintSlip.js';
import { useHints } from './hints/useHints.js';
import { CutsceneView } from './CutsceneView.js';
import type { FinishPicture } from '../finale/FinaleScene.js';
import { BattleView } from '../finale/battle/BattleView.js';
import { ROW_TAKEN } from '../finale/battle/model.js';
import { StageClearCard } from './StageClearCard.js';
import { isScoredStage, landingMarkers } from './feedback.js';
import { stages } from './content.js';
import { HoofprintGauge } from './HoofprintGauge.js';
import { darknessFor } from '../scene/darkness.js';
import { NotaryGauge } from './NotaryGauge.js';
import { CounterGauge } from './CounterGauge.js';
import { YankedSlot } from './YankedSlot.js';
import type { Position } from '@escape/engine';
import { createEngine } from '@escape/engine';
import { ScriptPanel } from './ScriptPanel.js';
import type { Legend, Stage } from '@escape/world';
import { throwbackAreas } from '../scene/hazards.js';
import { FieldView } from '../scene/FieldView.js';
import { DialogueBox } from '../story-ui/DialogueBox.js';
import { ObjectiveHud } from '../story-ui/ObjectiveHud.js';
import { resultData, type Session } from './session.js';
import { stagePar } from './stageScoring.js';
import type { StoryContent } from '@escape/story';

/** A script shows its own instructions. */
const NO_HINTS: readonly string[] = [];

interface PlayScreenProps {
  readonly onOpenHelp?: () => void;
  readonly onOpenMenu?: () => void;
  /** Number the rows and columns beside the map. */
  readonly stepNumbers?: boolean;
  /** The clear card also shows the star rules and the fastest way. */
  readonly clearDetails?: boolean;
  readonly onClearDetails?: () => void;
  readonly helpCommand?: string | null;
  /** How many times `:hint` was asked for in this sitting. */
  readonly hintRequests?: number;
  readonly onAskHint?: () => void;
  readonly helpOpen?: boolean;
  /** Stages cleared in this game, including after the replayed stage's entry. */
  readonly clearedStages?: readonly string[];
  readonly session: Session;
  readonly stage: Stage;
  readonly legend: Legend;
  readonly content: StoryContent;
  readonly objectives: readonly string[];
  readonly showSource: boolean;
  readonly scriptStamp?: boolean;
  readonly onAdvance: () => void;
  readonly onReplay?: () => void;
  /** Keys the Copybook can drill after this stage; empty hides the clear card's practise button. */
  readonly practiseKeys?: readonly string[];
  readonly onPractise?: () => void;
  readonly finishPicture?: MutableRefObject<FinishPicture | null>;
  readonly busy?: MutableRefObject<boolean>;
  /** The world's title card is over the stage. */
  readonly covered?: boolean;
}
export function PlayScreen({ onOpenHelp, onOpenMenu, stepNumbers = false, clearDetails = false, onClearDetails, hintRequests = 0, onAskHint, helpCommand, helpOpen = false, clearedStages, session, stage, legend, content, objectives, showSource, onAdvance, onReplay, practiseKeys = [], onPractise, scriptStamp = false, finishPicture, busy, covered = false }: PlayScreenProps) {
  const { world } = session;
  // A text stage scores the keys typed into its script; after the solve the script is closed, so use the kept count.
  const score = stage.type === 'text' ? session.clearedKeys ?? world.script?.keys ?? 0 : world.turn;
  const notebook = useNotebook(session, stage, content, clearedStages);
  const showKeyCard = notebook.entries.length > 0 && !scriptStamp;
  useNotebookDucking(showKeyCard);
  useStarChimes(Boolean(session.clearCard && !scriptStamp && isScoredStage(stage)), starsFor(score, stagePar(stage), heartsLost(stage, world.hearts)));
  const field = useRef<HTMLDivElement>(null);
  /** The finale is showing something: a picture that moves waits until it is over. */
  const [playing, setPlaying] = useState(false);
  const uses = useMotionUses(session);
  const markers = useMemo(() => landingMarkers({ world, queue: session.queue }, stage, legend, stages, uses),
    [world, stage, legend, uses, session.queue.length]);
  const presentation = session.queue[0];
  const dialogue = presentation?.type === 'dialogue'
    ? content.dialogues.find(item => item.id === presentation.dialogue) : undefined;
  const cutscene = presentation?.type === 'cutscene'
    ? content.cutscenes.find(item => item.id === presentation.cutscene) : undefined;
  const result = resultData(session);
  const activeEngine = world.script?.engine ?? world.engine;
  const darkness = darknessFor(stage, world.flags);
  const script = stage.scripts.find(item => item.id === world.script?.id
    // A finished page stays on the desk while the story goes on: a text stage has nothing else to show.
    || ((scriptStamp || stage.type === 'text') && world.solvedScripts[item.id] !== undefined));
  const scriptDone = script !== undefined && world.script === null;
  const scriptEngine = world.script?.engine ?? (script ? createEngine().init(world.solvedScripts[script.id] ?? script.startLines) : null);
  const canShowObjective = !darkness && stage.type !== 'text' && !script
    && session.queue.length === 0 && !session.clearCard && world.status === 'playing';
  const guide = activeGuide(content, session.story, world);
  const visibleGuide = session.queue.length === 0 && !session.clearCard && !showKeyCard && world.status === 'playing' ? guide : null;
  const quiet = session.queue.length > 0 || Boolean(session.clearCard) || showKeyCard || scriptStamp || world.status !== 'playing';
  const { known, late } = useKnownKeys(session, guide, stage.world);
  const hints = useHints({ session, hints: script ? NO_HINTS : stage.hints, objective: objectives[0] ?? '', guideKeys: guide?.keys ?? [],
    requests: hintRequests, quiet, scriptId: script?.id ?? '' });
  // In a late world only `:hint` brings the keys back; before that, being stuck does too.
  const fromMemory = known && !hints.hint && (late || !hints.stuck);
  const mapGuide = canShowObjective && !(late && fromMemory) ? visibleGuide : null;
  const positioned = Boolean(visibleGuide?.standAt?.some(at => at.line === activeEngine.cursor.line && at.col === activeEngine.cursor.col));
  const target = useMemo(() => canShowObjective ? objectiveTarget(content, session.story, stage, world) : null,
    [content, session.story, stage, world.entities, canShowObjective]);
  const nearestStand = mapGuide?.standAt?.reduce<Position | null>((nearest, at) => {
    const distance = (cell: Position) => Math.abs(cell.line - activeEngine.cursor.line) + Math.abs(cell.col - activeEngine.cursor.col);
    return !nearest || distance(at) < distance(nearest) ? at : nearest;
  }, null);
  const targetEntity = target ? world.entities.find(entity => entity.at.line === target.line && entity.at.col === target.col)?.id : undefined;
  const heartNote = useHeartNote(session, stage, quiet);
  // While somebody speaks or a card is open, only they do. Clearing a stage also begins the next quest at once.
  const shownObjectives = quiet ? [] : stage.id === 'last-page' && guide?.keys.join('') === 'u' ? [ROW_TAKEN] : objectives;
  const prompt = session.queue.length || session.clearCard || showKeyCard || scriptStamp ? null : pendingPrompt(activeEngine, stageCommands(stage));
  const page = stage.type === 'text' || script !== undefined;
  return <main className="play-screen" data-page={page} data-window={stage.windowHeight !== undefined}>
    <header className="play-header">
      <ObjectiveHud title={stage.title} gauges={<>
        {['warehouse', 'customs', 'counter'].includes(stage.id) && <YankedSlot registers={world.engine.registers} expanded={stage.id !== 'warehouse'} />}
        {stage.id === 'counter' && <CounterGauge world={world} />}
        {stage.id === 'notary' && <NotaryGauge world={world} />}
        {stage.id === 'labyrinth' && <HoofprintGauge world={world} />}
      </>} guide={visibleGuide} fromMemory={fromMemory} ownMove={late} trail={trailLine(stage.world)} positioned={positioned} objectives={shownObjectives} hearts={world.hearts} maxHearts={stage.type === 'text' ? 0 : stage.hearts} heartNote={heartNote} />
    </header>
    <div className="play-field" ref={field}>
      {script && scriptEngine ? <ScriptPanel script={script} engine={scriptEngine} solved={scriptDone} stamp={scriptStamp} hintRequests={hintRequests} /> : stage.type === 'text' ? null : stage.id === 'last-page' ? <BattleView world={world} events={session.lastEvents} step={currentQuest(content, session.story)?.step.id} talking={session.queue.length > 0} busy={busy} onPlaying={setPlaying} covered={covered} label={`${stage.title}. ${stage.goalText}`} /> : <FieldView stepNumbers={stepNumbers} {...(darkness ? { darkness } : {})} state={world} events={session.lastEvents} stage={stage}
      objectiveTarget={showKeyCard ? null : nearestStand ?? target} {...(targetEntity && !showKeyCard ? { objectiveEntity: targetEntity } : {})} standAt={mapGuide?.standAt ?? []} signs={signsFor(world, currentQuest(content, session.story)?.step.id)} hideCursor={presentation?.type === 'cutscene'}
      hideObjective={showKeyCard || session.queue.length > 0 || session.clearCard || world.status !== 'playing'}
      markers={markers} legend={legend} showSource={showSource} hazards={throwbackAreas(stage, content, world.flags)} />}
      <HintSlip hint={quiet || heartNote ? null : hints.hint}
        place={(note, key) => <DialoguePlacement key={key} field={field} world={world} stage={stage} follow>{note}</DialoguePlacement>} />
      <ActionToast events={session.lastEvents} stage={stage} world={world} legend={legend}
        hidden={Boolean(presentation || session.clearCard || showKeyCard || scriptStamp || world.status !== 'playing')} />
      {dialogue && presentation && !scriptStamp && world.status !== 'dead' && <DialoguePlacement key={dialogue.id} field={field} world={world} stage={stage}>
        <DialogueBox dialogueId={dialogue.id} lines={dialogue.lines} activeIndex={presentation.index} onFinish={onAdvance} />
      </DialoguePlacement>}
    </div>
    <StatusLine engine={activeEngine} prompt={prompt} helpKey={helpKeyFor(stage)} page={page} helpCommand={helpCommand} onOpenHelp={onOpenHelp} onOpenMenu={onOpenMenu}
      onAskHint={hints.available && hints.stuck && !quiet ? onAskHint : undefined} />
    {showKeyCard && <Notebook key={notebook.entries.map(entry => entry.key).join()} entries={notebook.entries} suspended={helpOpen} onDismiss={notebook.close} onOpenHelp={onOpenHelp} />}
    {session.clearCard && !scriptStamp && <StageClearCard session={session} stage={stage} onContinue={onAdvance} onReplay={onReplay ?? (() => {})}
      details={clearDetails} {...(onClearDetails ? { onDetails: onClearDetails } : {})}
      {...(onPractise && practiseKeys.length > 0 ? { practise: { keys: practiseKeys, onPractise } } : {})} />}
    {world.status === 'dead' ? <section className="play-panel play-card play-card--death" role="dialog" aria-label="You were unwritten">
      <h2>You were unwritten.</h2><p>No hearts left. You go back to where the game last saved.</p><p><KeyText text={deathHint(content, world.stage)} /></p>
      <button onClick={onAdvance}>Press any key to return</button>
    </section> : scriptStamp ? null : <>
      {cutscene && presentation && !playing && <CutsceneView id={cutscene.id} index={presentation.index} beat={cutscene.beats[presentation.index]} stage={stage} legend={legend} world={world} finishPicture={finishPicture} onAdvance={onAdvance} />}
      {presentation?.type === 'teach' && <section className="play-panel" role="dialog" aria-label="Lesson">
        <h2>{presentation.skill}</h2><p>Lesson practice is coming in a later stage.</p><button onClick={onAdvance}>Continue</button>
      </section>}
      {!session.clearCard && presentation?.type === 'ending' && presentation.ending !== 'recover' && <section className="play-panel" role="dialog" aria-label="Ending">
        <h1>UNSAVED</h1>
        <p>{result.keys} keys typed.</p><p>{result.hearts} of {stage.hearts} hearts left.</p>
        <button onClick={onAdvance}>Enter to go on</button>
      </section>}
      {!session.clearCard && presentation?.type === 'ending' && presentation.ending === 'recover' && <section className="play-title play-ending" role="dialog" aria-label="Ending">
        <TitleScene saved />
        <div className="play-title__menu">
          <p className="play-title__file">folio.txt written</p>
          <h1 aria-label="Saved"><s aria-hidden="true">UN</s><span aria-hidden="true">SAVED</span></h1>
          <p>The lamp is lit. Every row is there, and somebody is waiting for the next one.</p>
          <p>Thank you for reading.</p>
          <button onClick={onAdvance}>Enter to return to title</button>
        </div>
      </section>}
      {world.status === 'cleared' && !session.clearCard && !presentation && <section className="play-panel" role="dialog" aria-label="Stage cleared">
        <h2>To be continued.</h2>
        <p>{result.keys} keys typed.</p>
        <p>{result.hearts} of {stage.hearts} hearts left.</p>
        <button onClick={onAdvance}>Enter to return to title</button>
      </section>}
    </>}
  </main>;
}

export function deathHint(content: StoryContent, stageId = 'margin'): string {
  return (content.dialogues.find(dialogue => dialogue.id === `${stageId}.death-hint`)
    ?? content.dialogues.find(dialogue => dialogue.id === 'margin.death-hint'))?.lines[0]?.text ?? '';
}

const KEYCAP_COMMANDS: Readonly<Record<string, string>> = { 'Ctrl-d': '<C-d>', 'Ctrl-u': '<C-u>' };

/** True when the stage accepts the command a keycap shows: `4x` is `x`, `db` is `d`, `"a` is `"`, `ma` is `m`. */
export function keycapAllowed(keycap: string, allowed: readonly string[]): boolean {
  const command = KEYCAP_COMMANDS[keycap] ?? keycap.replace(/^[1-9][0-9]*/, '');
  return allowed.includes(command) || allowed.includes(command.slice(0, 2)) || allowed.includes(command.charAt(0));
}

/** The keycaps a stage shows: what the player has learned, minus what the stage switches off. */
export function stageKeycaps(stage: Stage, flags: Readonly<Record<string, boolean>>): readonly string[] {
  const learned = learnedKeycaps(flags, stage.type === 'text', stage.id);
  const allowed = stage.allowedCommands;
  return allowed === undefined ? learned : learned.filter(keycap => keycapAllowed(keycap, allowed));
}

export function learnedKeycaps(flags: Readonly<Record<string, boolean>>, textStage = true, stageId = ''): readonly string[] {
  if (stageId === 'last-page') return ['h', 'j', 'k', 'l', '0', 'f', '{', 'gg', '/', '?', 'cw', 'ci"', 'dd', 'yy', 'p', 'u', ':w'];
  if (stageId === 'log') return ['h', 'j', 'k', 'l', 'w', 'b', 'e', '0', '$', 'i', 'A', '<Esc>', ':w'];
  if (stageId === 'roll') return ['j', 'k', '0', 'w', 'e', 'I', 'a', 'A', 'qa', 'q', '@a', '7@a', 'u', '<Esc>'];
  if (stageId === 'program') return ['h', 'j', 'k', 'l', 'w', 'b', ':%s/', '>', '>>', 'gUiw', 'J', '<C-a>', 'V', 'u', '<Esc>'];
  if (stageId === 'study') return ['h', 'j', 'k', 'l', '0', 'f', 'w', 'b', '}', '<C-v>', 'V', 'v', 'I', '$c', 'd', 'u', '<Esc>'];
  // Only what each stage allows (its allowedCommands).
  if (stageId === 'labyrinth') return ['h', 'j', 'k', 'l', '/', '?', 'n', 'N', 'ma', '`a', "'a"];
  if (stageId === 'marked') return ['h', 'j', 'k', 'l', 'w', 'b', 'e', '0', '$', 'ma', '`a', "'a"];
  // Only what the Gallery allows (its allowedCommands): searches and long leaps are switched off there.
  if (stageId === 'gallery') return ['h', 'j', 'k', 'l', '*', '#', 'n', 'N', 'w', 'b', 'e', '0', '$'];
  if (stageId === 'mouth') return ['h', 'j', 'k', 'l', '/', '?', 'n', 'N'];
  if (stageId === 'contract') return ['h', 'j', 'k', 'l', '0', 'gg', 'G', 'f', '}', 'ci"', 'ci(', 'ci[', 'cit', 'cip', 'dap', '.', 'u', '<Esc>'];
  if (stageId === 'notary') return ['h', 'j', 'k', 'l', '0', '2j', 'w', 'da[', 'da{', 'dit', 'u', '<C-r>'];
  if (stageId === 'archive') return ['h', 'j', 'k', 'l', '}', '{', 'gg', 'G', 'dap', 'yap', 'p', 'P', 'u', '<C-r>'];
  if (stageId === 'reading') return ['h', 'j', 'k', 'l', 'w', 'b', 'e', '%', 'da(', 'di(', '.', 'u', '<C-r>'];
  if (stageId === 'stacks') return ['h', 'j', 'k', 'l', 'w', 'b', 'e', 'd', 'diw', 'daw', '.', 'u', '<C-r>'];
  if (stageId === 'harbour') return ['h', 'j', 'k', 'l', 'w', 'b', 'gg', 'G', 'd', 'dd', 'p', 'c', 'cw', 'ct', 'C', 'P', 'yy', '.', '<Esc>'];
  if (stageId === 'manifest') return ['h', 'j', 'k', 'l', '0', '$', 'x', 'r', 'dd', 'u', 'D', 'i', 'a', '<Esc>', 'f', ';', '%', '}', 'G', 't'];
  return ['h', 'j', 'k', 'l', ...(flags['margin.knows-counts'] ? ['3l'] : []),
    ...(flags['lowlands.knows-w'] ? ['w', 'b'] : []),
    ...(flags['lowlands.knows-e'] ? ['e'] : []),
    ...(flags['lowlands.knows-dollar'] ? ['$'] : []),
    ...(flags['lighthouse.knows-zero'] ? ['0'] : []),
    ...(flags['quarry.knows-x'] ? ['x', '4x'] : []),
    ...(flags['quarry.knows-r'] ? ['r', '5r='] : []),
    ...(flags['cut.knows-dd'] ? ['dd'] : []),
    ...(flags['cut.knows-u'] ? ['u'] : []),
    ...(flags['cut.knows-redo'] ? ['<C-r>'] : []),
    ...(flags['shaft.knows-dot'] ? ['.'] : []),
    ...(textStage && flags['ledger.knows-o'] ? ['o', 'D'] : []),
    ...(flags['canopy.knows-f'] ? ['f', 'fH'] : []),
    ...(flags['canopy.knows-repeat'] ? [';', ','] : []),
    ...(flags['canopy.knows-t'] ? ['t', 't@'] : []),
    ...(['glades', 'gates'].includes(stageId) ? ['}', '{'] : []),
    ...(flags['glades.lamp'] ? ['gg'] : []),
    ...(flags['glades.lamp-mid'] ? ['G'] : []),
    ...(flags['gates.met-shut'] ? ['%'] : []),
    ...(flags['gates.asked'] ? ['Ctrl-d', 'Ctrl-u'] : []),
    ...(flags['jetty.asked'] ? ['d', 'db'] : []),
    ...(['warehouse', 'customs', 'counter'].includes(stageId) ? ['y', 'yw', 'p'] : []),
    ...(stageId === 'counter' ? ['8p'] : []),
    ...(['customs', 'counter'].includes(stageId) ? ['"', '"a', '"0'] : [])];
}

