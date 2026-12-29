import type { EngineState } from '@escape/engine';
import type { Script } from '@escape/world';
import { useEffect, useRef, useState } from 'react';
import { Sheet } from './script/Sheet.js';
import { tasksFor } from './script/tasks.js';

/** What the sheet is called above its target text. */
const TARGET_NAMES: Readonly<Record<string, string>> = { 'log.book': 'log', 'roll.book': 'list', 'program.book': 'program', 'study.book': 'index', 'contract.book': 'contract', 'manifest.book': 'manifest' };
export const SET_RIGHT_MS = 400;

interface ScriptPanelProps {
  readonly script: Script;
  readonly engine: EngineState;
  readonly solved?: boolean;
  /** The word that it is right, for the moment it is solved. */
  readonly stamp?: boolean;
  /** Counts `:hint`; only its changes matter. */
  readonly hintRequests?: number;
}

export function ScriptPanel({ script, engine, solved = false, stamp = false, hintRequests = 0 }: ScriptPanelProps) {
  const tasks = tasksFor(script.id, engine).map(task => solved ? { ...task, done: true } : task);
  const current = tasks.find(task => !task.done)?.task ?? '';
  // What was asked belongs to its task: the next one is the player's own again.
  const [told, setTold] = useState('');
  const seen = useRef(hintRequests);
  useEffect(() => {
    if (seen.current === hintRequests) return;
    seen.current = hintRequests;
    setTold(current);
  }, [hintRequests, current]);
  const target = script.goals.find(goal => goal.type === 'transform');
  return <Sheet key={script.id} id={script.id} title={script.title} className={script.id === 'contract.book' ? ' script-panel--contract' : ''}
    goal={script.goalText} tasks={tasks.map(({ alone, ...task }) => alone && task.task !== told ? { ...task, alone } : task)} engine={engine} given={script.startLines}
    {...(target ? { target: { name: TARGET_NAMES[script.id] ?? 'ledger', lines: target.targetLines } } : {})}>
    {stamp && <div className="script-stamp" role="status">Set right</div>}
  </Sheet>;
}
