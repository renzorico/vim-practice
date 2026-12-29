import { Component, type ErrorInfo, type ReactNode } from 'react';
import { openTab, reportUrl } from '../about.js';
import { trackError } from '../analytics/track.js';
import { localDate } from '../drills/daily.js';
import { download } from '../play2/menu/download.js';
import { writeSaveFile } from '../play2/menu/saveFile.js';
import { isOwnError } from './ownError.js';

interface Props { readonly children: ReactNode }
interface State {
  /** The screens could not be drawn: nothing of the game is left. */
  readonly crash: Error | null;
  /** Something failed beside them, the map for one. The game may still go on, so it stays. */
  readonly fault: Error | null;
}

const reload = (): void => window.location.reload();
const report = (error: Error): void => openTab(reportUrl({ error: error.message }));

/** What the player sees when the game breaks, in place of an empty page. */
export class CrashGuard extends Component<Props, State> {
  override state: State = { crash: null, fault: null };
  private readonly reported = new Set<string>();

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { crash: error instanceof Error ? error : new Error(String(error)) };
  }

  override componentDidMount(): void {
    window.addEventListener('error', this.onError);
    window.addEventListener('unhandledrejection', this.onRejection);
  }

  override componentWillUnmount(): void {
    window.removeEventListener('error', this.onError);
    window.removeEventListener('unhandledrejection', this.onRejection);
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('The game stopped.', error, info.componentStack);
    trackError(error instanceof Error ? error : new Error(String(error)), true);
  }

  private readonly onError = (event: ErrorEvent): void => this.note(event.error);
  private readonly onRejection = (event: PromiseRejectionEvent): void => this.note(event.reason);
  private note(error: unknown): void {
    if (!isOwnError(error, window.location.origin)) return;
    // A fault that repeats on every frame is one fault.
    if (!this.reported.has(error.message)) { this.reported.add(error.message); trackError(error, false); }
    this.setState(({ fault }) => ({ fault: fault ?? error }));
  }

  override render(): ReactNode {
    const { crash, fault } = this.state;
    if (crash) return <CrashScreen error={crash} />;
    return <>
      {this.props.children}
      {fault && <div className="crash-bar" role="alert">
        <p>Something went wrong. If the game does not answer, reload the page.</p>
        <button type="button" onClick={reload}>Reload</button>
        <button type="button" onClick={() => report(fault)}>Report it</button>
        <button type="button" onClick={() => this.setState({ fault: null })}>Close</button>
      </div>}
    </>;
  }
}

function CrashScreen({ error }: { readonly error: Error }) {
  const save = writeSaveFile(() => window.localStorage);
  return <main className="crash-screen" role="alert">
    <h1>The page tore.</h1>
    <p>This one is our fault, not yours: the game hit an error and stopped.</p>
    <p>{save ? 'Your game is kept in this browser. Reload to go on from the start of the stage you were in.' : 'Reload to start the game again.'}</p>
    <div className="crash-screen__actions">
      <button type="button" autoFocus onClick={reload}>Reload the game</button>
      <button type="button" onClick={() => report(error)}>Report it on GitHub</button>
      {save && <button type="button" onClick={() => download(`unsaved-${localDate(new Date())}.json`, save)}>Save my game to a file</button>}
    </div>
    <p className="crash-screen__error">{error.message}</p>
  </main>;
}
