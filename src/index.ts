/**
 * @flysim-apps/flydonate-sdk — framework-agnostic core.
 *
 * Poll a FlyDonate overlay feed and receive config + goal + live donation
 * alerts. No framework required; see `./react` for a hook and `./features` for
 * a Redux Toolkit slice.
 */
export * from './types';

import type { DonationAlert, Goal, OverlayConfig } from './types';

export interface FlyDonateClientOptions {
  /** Base overlay feed URL, e.g. `https://flydonate.com/overlay/{token}`. */
  feedUrl: string;
  /** How often to refetch config + goal (ms). Default 15000. */
  configIntervalMs?: number;
  /** How often to poll for new alerts (ms). Default 4000. */
  alertsIntervalMs?: number;
  /** Max alerts fetched per poll. Default 10. */
  alertsLimit?: number;
  /** Custom fetch (Node / testing). Defaults to global `fetch`. */
  fetchImpl?: typeof fetch;
}

export type FlyDonateEvent =
  | { type: 'config'; config: OverlayConfig }
  | { type: 'goal'; goal: Goal | null }
  | { type: 'alert'; alert: DonationAlert };

export type FlyDonateListener = (event: FlyDonateEvent) => void;

const DEFAULTS = { configIntervalMs: 15_000, alertsIntervalMs: 4_000, alertsLimit: 10 };

/**
 * Polls a FlyDonate overlay feed and emits events. On connect it primes the
 * alert cursor to the latest id WITHOUT replaying history, so only donations
 * that arrive while connected animate.
 */
export class FlyDonateClient {
  private readonly base: string;
  private readonly configIntervalMs: number;
  private readonly alertsIntervalMs: number;
  private readonly alertsLimit: number;
  private readonly fetchImpl?: typeof fetch;

  private readonly listeners = new Set<FlyDonateListener>();
  private timers: ReturnType<typeof setInterval>[] = [];
  private cursor = 0;
  private primed = false;
  private running = false;

  constructor(options: FlyDonateClientOptions) {
    if (!options?.feedUrl) throw new Error('FlyDonateClient: feedUrl is required');
    this.base = options.feedUrl.replace(/\/+$/, '');
    this.configIntervalMs = options.configIntervalMs ?? DEFAULTS.configIntervalMs;
    this.alertsIntervalMs = options.alertsIntervalMs ?? DEFAULTS.alertsIntervalMs;
    this.alertsLimit = options.alertsLimit ?? DEFAULTS.alertsLimit;
    this.fetchImpl = options.fetchImpl;
  }

  /** Subscribe to feed events. Returns an unsubscribe function. */
  on(listener: FlyDonateListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Begin polling. Idempotent. */
  start(): void {
    if (this.running) return;
    this.running = true;
    void this.pollConfig();
    void this.pollAlerts();
    this.timers.push(setInterval(() => void this.pollConfig(), this.configIntervalMs));
    this.timers.push(setInterval(() => void this.pollAlerts(), this.alertsIntervalMs));
  }

  /** Stop polling. */
  stop(): void {
    this.timers.forEach((t) => clearInterval(t));
    this.timers = [];
    this.running = false;
  }

  private emit(event: FlyDonateEvent): void {
    for (const l of [...this.listeners]) {
      try {
        l(event);
      } catch {
        /* a listener throwing must not break the feed */
      }
    }
  }

  private doFetch(path: string): Promise<Response> {
    const f = this.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : undefined);
    if (!f) throw new Error('FlyDonateClient: no fetch available — pass options.fetchImpl');
    return f(`${this.base}${path}`, { credentials: 'omit' });
  }

  private async pollConfig(): Promise<void> {
    try {
      const res = await this.doFetch('/config');
      if (!res.ok) return;
      const config = (await res.json()) as OverlayConfig;
      this.emit({ type: 'config', config });
      this.emit({ type: 'goal', goal: config.goal ?? null });
    } catch {
      /* transient — next tick retries */
    }
  }

  private async pollAlerts(): Promise<void> {
    try {
      const res = await this.doFetch(`/alerts?after=${this.cursor}&limit=${this.alertsLimit}`);
      if (!res.ok) return;
      const alerts = (await res.json()) as DonationAlert[];
      if (!Array.isArray(alerts) || alerts.length === 0) return;
      for (const a of alerts) {
        if (a.id > this.cursor) this.cursor = a.id;
      }
      if (!this.primed) {
        // First poll: adopt the cursor but don't replay historical donations.
        this.primed = true;
        return;
      }
      for (const a of alerts) this.emit({ type: 'alert', alert: a });
    } catch {
      /* transient */
    }
  }
}

/** Convenience factory. */
export function createFlyDonateClient(options: FlyDonateClientOptions): FlyDonateClient {
  return new FlyDonateClient(options);
}
