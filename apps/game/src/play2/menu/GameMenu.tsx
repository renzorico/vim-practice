import type { SoundMode } from '../../audio/settings.js';
import { ChoiceMenu } from './ChoiceMenu.js';

interface GameMenuProps {
  readonly stageTitle: string;
  readonly sound: SoundMode;
  readonly stepNumbers: boolean;
  readonly onClose: () => void;
  readonly onRestart: () => void;
  readonly onSound: () => void;
  readonly onStepNumbers: () => void;
  readonly onHelp: () => void;
  readonly onTitle: () => void;
}

/** The way out of a stage and the settings, over the dimmed map. */
export function GameMenu({ stageTitle, sound, stepNumbers, onClose, onRestart, onSound, onStepNumbers, onHelp, onTitle }: GameMenuProps) {
  return <ChoiceMenu title={stageTitle} label="Menu" leave="resume" onClose={onClose} items={[
    { label: 'Resume', run: onClose },
    { label: 'Restart stage', note: 'You start this stage from the beginning.', run: onRestart },
    { label: 'Sound', value: sound, run: onSound },
    { label: 'Step numbers', value: stepNumbers ? 'on' : 'off', note: 'The numbers beside the map: how many steps away each row and column is.', run: onStepNumbers },
    { label: 'Keys', run: onHelp },
    { label: 'Main menu', note: 'Your game is saved at the start of this stage.', run: onTitle },
  ]} />;
}
