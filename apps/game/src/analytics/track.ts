import type { PostHog } from 'posthog-js/dist/module.slim.no-external';
import { COUNTING_KEY, readCounting, saveCounting } from './setting.js';

/**
 * Counts how far people get in the game. Nothing is kept in the browser, nobody is named, and nothing the player types
 * is sent. Without a project key (development, tests, a copy of the code) nothing is loaded or sent at all.
 */
const PROJECT_KEY: string = (import.meta.env?.VITE_POSTHOG_KEY as string | undefined) ?? '';
const SERVICE = 'https://eu.i.posthog.com';
/** What is kept while the library is on its way; it only fills up when the library never comes. */
const MAX_WAITING = 200;
const MAX_ERROR_LENGTH = 300;

export type Facts = Readonly<Record<string, string | number | boolean | null>>;
interface Waiting { readonly name: string; readonly facts: object; readonly at: Date }

let on = false;
let client: PostHog | null = null;
let loading = false;
let waiting: Waiting[] = [];
/** The stage on screen, so that a crash says where it happened. */
let place: string | null = null;

/** False where the game was built without a project key: then there is nothing to turn off. */
export const canCount = PROJECT_KEY !== '';
export const isCounting = (): boolean => on;
export function setPlace(stage: string | null): void { place = stage; }

export function startCounting(): void {
  if (!canCount) return;
  // Turned off in another tab: it holds here too. `key` is null when the whole storage was cleared.
  window.addEventListener('storage', event => { if (event.key === COUNTING_KEY || event.key === null) setOn(readCounting()); });
  setOn(readCounting());
}
function setOn(wanted: boolean): void {
  if (wanted === on) return;
  on = wanted;
  if (on) send('$pageview', {}); else waiting = [];
}

/** The player's own choice, from the About menu. */
export function chooseCounting(wanted: boolean): void {
  saveCounting(wanted);
  setOn(canCount && wanted);
}

export function track(name: string, facts: Facts = {}): void { send(name, facts); }

/** For the moment the page goes away: an ordinary request would be cut off. */
export function trackLeaving(name: string, facts: Facts): void {
  if (on) client?.capture(name, facts, { transport: 'sendBeacon' });
}

export function trackError(error: Error, fatal: boolean): void {
  send('$exception', { stage: place, fatal, $exception_level: 'error',
    $exception_list: [{ type: error.name, value: error.message.slice(0, MAX_ERROR_LENGTH), mechanism: { handled: !fatal, synthetic: false } }] });
}

function send(name: string, facts: object): void {
  if (!on) return;
  if (client) { client.capture(name, { ...facts }); return; }
  if (waiting.length < MAX_WAITING) waiting.push({ name, facts, at: new Date() });
  void load();
}

async function load(): Promise<void> {
  if (loading) return;
  loading = true;
  try {
    // The small build: no recorder, no surveys, and it never fetches more code.
    const { default: library } = await import('posthog-js/dist/module.slim.no-external');
    library.init(PROJECT_KEY, {
      api_host: SERVICE, cookieless_mode: 'always', person_profiles: 'never',
      // Only the events named in this folder are sent.
      autocapture: false, capture_pageview: false, capture_pageleave: true, capture_performance: false,
      disable_session_recording: true, disable_surveys: true, advanced_disable_flags: true, disable_external_dependency_loading: true,
      // Each event goes at once: a batch still waiting would leave after the player has said no.
      request_batching: false,
      // The library also speaks when the page closes: the player's choice holds there too.
      before_send: event => on ? event : null,
    });
    client = library;
    const kept = waiting;
    waiting = [];
    for (const { name, facts, at } of kept) library.capture(name, { ...facts }, { timestamp: at });
  } catch { waiting = []; /* Blocked, or no network: the game does not need it. */ }
}
