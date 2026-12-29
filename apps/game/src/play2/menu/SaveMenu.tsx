import { useRef, useState } from 'react';
import type { ProgressStorage } from '../progress.js';
import { ChoiceMenu } from './ChoiceMenu.js';
import { MAX_SAVE_BYTES, loadSaveFile, readSaveFile, writeSaveFile, type SaveFile } from './saveFile.js';

interface SaveMenuProps {
  readonly storage: () => ProgressStorage;
  readonly stageIds: readonly string[];
  readonly titleOf: (stage: string) => string;
  /** True when there is a game here that a loaded one would replace. */
  readonly hasGame: boolean;
  readonly date: string;
  readonly onClose: () => void;
  readonly onLoaded: () => void;
}

function download(name: string, text: string): void {
  const address = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = address; link.download = name; link.click();
  URL.revokeObjectURL(address);
}

/** The game lives in this browser only: here it can be kept as a file, and taken to another computer. */
export function SaveMenu({ storage, stageIds, titleOf, hasGame, date, onClose, onLoaded }: SaveMenuProps) {
  const [message, setMessage] = useState('');
  const [found, setFound] = useState<SaveFile | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const keep = (): void => {
    const text = writeSaveFile(storage);
    if (text === null) { setMessage('This browser does not let the game read its own save.'); return; }
    download(`unsaved-${date}.json`, text);
    setMessage('Saved to your downloads.');
  };
  const take = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    const text = file.size > MAX_SAVE_BYTES ? '' : await file.text().catch(() => '');
    const save = readSaveFile(text, stageIds);
    setFound(save);
    setMessage(save ? '' : 'That file is not a game of UNSAVED.');
  };
  const replace = (): void => {
    if (!found) return;
    if (loadSaveFile(storage, found)) onLoaded(); else { setFound(null); setMessage('This browser refuses to keep it. Your game here is as it was.'); }
  };
  return <ChoiceMenu key={found ? 'found' : 'first'} title="Your save" label="Your save" leave="back" onClose={found ? () => setFound(null) : onClose} items={found ? [
    { label: 'No, go back', run: () => setFound(null) },
    { label: 'Load it', note: `That game stands at ${titleOf(found.progress.stage)}.${hasGame ? ' It takes the place of the game in this browser.' : ''}`, run: replace },
  ] : [
    ...(hasGame ? [{ label: 'Save to a file', note: 'Your game is kept in this browser only. A file keeps it safe, and takes it to another computer.', run: keep }] : []),
    { label: 'Load a file', note: 'Go on with a game that you saved to a file.', run: () => picker.current?.click() },
    { label: 'Back', run: onClose },
  ]}>
    <p className="game-menu__note" role="status">{message}</p>
    <input ref={picker} type="file" accept="application/json,.json" hidden onChange={event => { void take(event.target.files?.[0]); event.target.value = ''; }} />
  </ChoiceMenu>;
}
