import { AUTHOR, LICENCES_URL, SOURCE_URL, openTab, reportUrl } from '../about.js';
import { ChoiceMenu } from '../play2/menu/ChoiceMenu.js';

/** Who made the game, what it is built with, and where to say that something is wrong. */
export function AboutMenu({ onClose }: { readonly onClose: () => void }) {
  return <ChoiceMenu title="About UNSAVED" label="About UNSAVED" leave="back" onClose={onClose} items={[
    { label: 'Report a problem', note: 'Opens GitHub, in a new tab. You need an account there.', run: () => openTab(reportUrl()) },
    { label: 'See the code', note: 'Opens the project on GitHub in a new tab.', run: () => openTab(SOURCE_URL) },
    { label: 'Licences', note: 'The fonts and libraries in the game, in a new tab.', run: () => openTab(LICENCES_URL) },
    { label: 'Back', run: onClose },
  ]}>
    <div className="about-credits">
      <p>Made by <b>{AUTHOR}</b>, with Claude and Codex as the building crew.</p>
      <p>Fonts: Jersey 15 and JetBrains Mono. Built with Phaser and React.</p>
      <p>Vim was made by Bram Moolenaar and its community. This game is not part of the Vim project.</p>
    </div>
  </ChoiceMenu>;
}
