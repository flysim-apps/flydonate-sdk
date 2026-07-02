/**
 * Public contract for the FlyDonate overlay feed
 * (`https://flydonate.com/overlay/{token}`). Versioned and stable — this is the
 * seam every integration (FlyAround overlay, browser sources, bots) codes to.
 */

/** A donation goal. FUEL goals (from SimBrief) render as a fuel gauge. */
export interface Goal {
  title: string;
  /** Target in minor units (cents). */
  target: number;
  /** Raised so far in minor units (cents). */
  current: number;
  kind: 'CLASSIC' | 'FUEL';
  /** FUEL: block fuel from the OFP. */
  fuelAmount?: number | null;
  /** FUEL: `kg` | `lbs`. */
  fuelUnit?: string | null;
  /** FUEL: e.g. `EGLL → LFPG`. */
  route?: string | null;
  /** FUEL: aircraft ICAO type, e.g. `B738`. */
  aircraft?: string | null;
}

/** Text-to-speech settings; the overlay renders donor messages accordingly. */
export interface TtsConfig {
  enabled: boolean;
  voice?: string | null;
  /** `plain` | `atc` (radio-filtered transmission). */
  style: string;
  /** Callsign used by the `atc` style, e.g. `FlyDonate 421`. */
  callsign?: string | null;
  /** Only read messages at/above this amount (minor units). */
  minCents: number;
}

/** Overlay config — `GET {feedUrl}/config`. */
export interface OverlayConfig {
  goal: Goal | null;
  sfxEnabled: boolean;
  /** Salutation template; `{alias}` and `{amount}` are substituted. */
  salutation: string;
  /** `slide` | `fade` | `pop`. */
  animation: string;
  alertDurationMs: number;
  showAlias: boolean;
  showAmount: boolean;
  showMessage: boolean;
  tts: TtsConfig;
}

/** An incoming donation alert — `GET {feedUrl}/alerts?after={cursor}`. */
export interface DonationAlert {
  id: number;
  alias: string;
  message?: string | null;
  /** Minor units (cents). */
  amount: number;
  currency: string;
}

/** Render the salutation template with a specific alert + config. */
export function formatSalutation(config: Pick<OverlayConfig, 'salutation'>, alert: DonationAlert): string {
  const amount = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: (alert.currency || 'usd').toUpperCase(),
    maximumFractionDigits: alert.amount % 100 ? 2 : 0,
  }).format(alert.amount / 100);
  return (config.salutation || 'Thanks {alias} for {amount}! ⛽')
    .replaceAll('{alias}', alert.alias || 'Anonymous')
    .replaceAll('{amount}', amount);
}
