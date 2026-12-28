/** The top line of a full-screen menu: its name, the keys that move the choice, and the way out. */
export function MenuHeader({ title, choose, enter, onBack }: {
  readonly title: string; readonly choose: string; readonly enter: string; readonly onBack: () => void;
}) {
  return <header className="night-menu__header">
    <h1>{title}</h1>
    <p><kbd>h</kbd><kbd>j</kbd><kbd>k</kbd><kbd>l</kbd> or the mouse: choose {choose} · <kbd>Enter</kbd> {enter}</p>
    <button type="button" onClick={onBack}><kbd>Esc</kbd> Back to title</button>
  </header>;
}
