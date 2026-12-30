import React, { createContext, useContext } from 'react';
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/** App-wide preferences from the Settings screen. Stored on the device (see storage.ts). */
export interface Settings {
  /** End the turn by itself after the third dart. Off: the turn waits for ✓. Copied into each new game's setup. */
  autoEndTurn: boolean;
  /** Keypad an x01 game opens on. */
  x01Entry: 'dart' | 'total';
  /** Show the checkout route line in x01. */
  checkoutHints: boolean;
  /** Tapping the next player's side of the scoreboard ends the turn. */
  tapToPass: boolean;
  /** Stop the screen dimming or locking while a game is open. */
  keepAwake: boolean;
  /** A short vibration on every keypad tap. */
  haptics: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  autoEndTurn: false,
  x01Entry: 'dart',
  checkoutHints: true,
  tapToPass: true,
  keepAwake: true,
  haptics: true,
};

/** Fill in anything missing (a setting added in a later version) and drop anything unknown. */
export function withDefaults(saved: Partial<Settings> | null | undefined): Settings {
  const out = { ...DEFAULT_SETTINGS };
  if (!saved || typeof saved !== 'object') return out;
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
    const value = saved[key];
    if (typeof value === typeof DEFAULT_SETTINGS[key]) (out as Record<string, unknown>)[key] = value;
  }
  if (out.x01Entry !== 'dart' && out.x01Entry !== 'total') out.x01Entry = DEFAULT_SETTINGS.x01Entry;
  return out;
}

const SettingsContext = createContext<Settings>(DEFAULT_SETTINGS);

export function SettingsProvider({ value, children }: { value: Settings; children: React.ReactNode }) {
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Settings {
  return useContext(SettingsContext);
}

/**
 * A light tick for a key press. On Android this is the system's on-screen-key
 * feedback (View.performHapticFeedback), which needs no VIBRATE permission
 * (that permission stays blocked in app.json) and follows the phone's own
 * "touch feedback" setting. Errors are ignored: feedback is never essential.
 */
export function tapFeedback(): void {
  if (Platform.OS === 'android') {
    Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Virtual_Key).catch(() => undefined);
  } else if (Platform.OS === 'ios') {
    Haptics.selectionAsync().catch(() => undefined);
  }
}

/** Wraps a press handler so it ticks first when vibration is on. */
export function useTap(): (fn: () => void) => () => void {
  const { haptics } = useSettings();
  return (fn) => () => {
    if (haptics) tapFeedback();
    fn();
  };
}
