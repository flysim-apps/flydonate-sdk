/**
 * @flysim-apps/flydonate-sdk/features — Redux Toolkit slice.
 *
 * For Redux consumers (e.g. the FlyAround desktop overlay). Add the reducer
 * under the `flydonate` key, then call `connectFlyDonateFeed(dispatch, opts)`
 * to stream the feed into the store.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { FlyDonateClient, type FlyDonateClientOptions } from '../index';
import type { DonationAlert, Goal, OverlayConfig } from '../types';

export interface FlyDonateState {
  config: OverlayConfig | null;
  goal: Goal | null;
  /** Recent alerts (most recent last), capped. */
  alerts: DonationAlert[];
}

const MAX_ALERTS = 50;

const initialState: FlyDonateState = { config: null, goal: null, alerts: [] };

export const flydonateSlice = createSlice({
  name: 'flydonate',
  initialState,
  reducers: {
    configReceived(state, action: PayloadAction<OverlayConfig>) {
      state.config = action.payload;
      state.goal = action.payload.goal ?? null;
    },
    goalReceived(state, action: PayloadAction<Goal | null>) {
      state.goal = action.payload;
    },
    alertReceived(state, action: PayloadAction<DonationAlert>) {
      state.alerts.push(action.payload);
      if (state.alerts.length > MAX_ALERTS) state.alerts.shift();
    },
    alertConsumed(state, action: PayloadAction<number>) {
      state.alerts = state.alerts.filter((a) => a.id !== action.payload);
    },
    reset() {
      return initialState;
    },
  },
});

export const { configReceived, goalReceived, alertReceived, alertConsumed, reset } = flydonateSlice.actions;
export const flydonateReducer = flydonateSlice.reducer;

/**
 * Start the feed and pipe its events into a Redux store. Returns a disposer
 * that unsubscribes and stops polling.
 */
export function connectFlyDonateFeed(
  dispatch: (action: unknown) => void,
  options: FlyDonateClientOptions,
): () => void {
  const client = new FlyDonateClient(options);
  const off = client.on((e) => {
    if (e.type === 'config') dispatch(configReceived(e.config));
    else if (e.type === 'goal') dispatch(goalReceived(e.goal));
    else if (e.type === 'alert') dispatch(alertReceived(e.alert));
  });
  client.start();
  return () => {
    off();
    client.stop();
  };
}

type WithFlyDonate = { flydonate?: FlyDonateState };

export const selectFlyDonateConfig = (s: WithFlyDonate): OverlayConfig | null => s.flydonate?.config ?? null;
export const selectFlyDonateGoal = (s: WithFlyDonate): Goal | null => s.flydonate?.goal ?? null;
export const selectFlyDonateAlerts = (s: WithFlyDonate): DonationAlert[] => s.flydonate?.alerts ?? [];
