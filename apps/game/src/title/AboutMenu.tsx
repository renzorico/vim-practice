import { useState } from 'react';
import { canCount, chooseCounting, isCounting } from '../analytics/track.js';
import { AUTHOR, LICENCES_URL, PRIVACY_URL, SOURCE_URL, openTab, reportUrl } from '../about.js';
import { ChoiceMenu } from '../play2/menu/ChoiceMenu.js';

/** Who made the game, what it is built with, and where to say that something is wrong. */
export function AboutMenu({ onClose }: { readonly onClose: () => void }) {
  const [counting, setCounting] = useState(isCounting);
  const toggle = (): void => { chooseCounting(!counting); setCounting(!counting); };
  return <ChoiceMenu title="About UNSAVED" label="About UNSAVED" leave="back" onClose={onClose} items={[
    { label: 'Report a problem', note: 'Opens GitHub, in a new tab. You need an account there.', run: () => openTab(reportUrl()) },
    ...(canCount ? [{ label: 'Count my visit', value: counting ? 'on' : 'off', note: 'Counts how far people get. No name, no cookies, nothing you type.', run: toggle }] : []),
    { label: 'Privacy', note: 'What is counted and what is not, in a new tab.', run: () => openTab(PRIVACY_URL) },
    { label: 'See the code', note: 'Opens the project on GitHub in a new tab.', run: () => openTab(SOURCE_URL) },
    { label: 'Licences', note: 'Phaser, React, the fonts and the rest, in a new tab.', run: () => openTab(LICENCES_URL) },
    { label: 'Back', run: onClose },
  ]}>
    <div className="about-credits">
      <p>Made by <b>{AUTHOR}</b>, with Claude and Codex as the building crew.</p>
      <p>Vim was made by Bram Moolenaar and its community. This game is not part of the Vim project.</p>
    </div>
  </ChoiceMenu>;
}
