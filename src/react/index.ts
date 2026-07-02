/**
 * @flysim-apps/flydonate-sdk/react — React hook.
 *
 * `useFlyDonateFeed(feedUrl)` connects to a FlyDonate overlay feed and returns
 * live config + goal plus a single `currentAlert` that surfaces one donation at
 * a time for `config.alertDurationMs`, so a consumer can just animate it.
 */
import { useEffect, useRef, useState } from 'react';
import { FlyDonateClient, type FlyDonateClientOptions } from '../index';
import type { DonationAlert, Goal, OverlayConfig } from '../types';

export interface FlyDonateFeedState {
  config: OverlayConfig | null;
  goal: Goal | null;
  /** The alert currently on screen (one at a time), or null. */
  currentAlert: DonationAlert | null;
}

const GAP_MS = 500;

export function useFlyDonateFeed(
  feedUrl?: string,
  options?: Omit<FlyDonateClientOptions, 'feedUrl'>,
): FlyDonateFeedState {
  const [config, setConfig] = useState<OverlayConfig | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [currentAlert, setCurrentAlert] = useState<DonationAlert | null>(null);

  const queue = useRef<DonationAlert[]>([]);
  const showing = useRef(false);
  const durationMs = useRef(6000);

  useEffect(() => {
    durationMs.current = config?.alertDurationMs ?? 6000;
  }, [config]);

  useEffect(() => {
    if (!feedUrl) return;

    let disposed = false;
    const timeouts: ReturnType<typeof setTimeout>[] = [];

    const pump = () => {
      if (disposed || showing.current) return;
      const next = queue.current.shift();
      if (!next) return;
      showing.current = true;
      setCurrentAlert(next);
      timeouts.push(
        setTimeout(() => {
          setCurrentAlert(null);
          showing.current = false;
          timeouts.push(setTimeout(pump, GAP_MS));
        }, durationMs.current),
      );
    };

    const client = new FlyDonateClient({ feedUrl, ...options });
    const off = client.on((e) => {
      if (e.type === 'config') setConfig(e.config);
      else if (e.type === 'goal') setGoal(e.goal);
      else if (e.type === 'alert') {
        queue.current.push(e.alert);
        pump();
      }
    });
    client.start();

    return () => {
      disposed = true;
      off();
      client.stop();
      timeouts.forEach((t) => clearTimeout(t));
      queue.current = [];
      showing.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedUrl]);

  return { config, goal, currentAlert };
}
