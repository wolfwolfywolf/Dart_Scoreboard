import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { Label, Screen, Segmented } from '../components/ui';
import { tapFeedback, type Settings } from '../settings';
import { colors } from '../theme';

/** One choice: a heading, two options, and a line explaining what it does. */
function Option<T extends string | boolean>({
  label,
  options,
  value,
  onChange,
  hint,
}: {
  label: string;
  options: [{ label: string; value: T }, { label: string; value: T }];
  value: T;
  onChange: (v: T) => void;
  hint: string;
}) {
  // Segmented wants string or number values, so booleans travel as 'on' / 'off'.
  const key = (v: T) => (typeof v === 'boolean' ? (v ? 'on' : 'off') : (v as string));
  return (
    <>
      <Label>{label}</Label>
      <Segmented
        options={options.map((o) => ({ label: o.label, value: key(o.value) }))}
        value={key(value)}
        onChange={(k) => onChange(options.find((o) => key(o.value) === k)!.value)}
      />
      <Text style={styles.hint}>{hint}</Text>
    </>
  );
}

const ON_OFF = [
  { label: 'On', value: true },
  { label: 'Off', value: false },
] as [{ label: string; value: boolean }, { label: string; value: boolean }];

export function SettingsScreen({
  settings,
  onChange,
  onBack,
}: {
  settings: Settings;
  onChange: (next: Settings) => void;
  onBack: () => void;
}) {
  const set = <K extends keyof Settings>(key: K) => (value: Settings[K]) => onChange({ ...settings, [key]: value });

  return (
    <Screen title="Settings" onBack={onBack} scroll>
      <ScrollView contentContainerStyle={styles.content}>
        <Option
          label="End turn after 3 darts"
          options={[
            { label: 'When I tap ✓', value: false },
            { label: 'Automatically', value: true },
          ]}
          value={settings.autoEndTurn}
          onChange={set('autoEndTurn')}
          hint={
            settings.autoEndTurn
              ? 'The turn passes as soon as the third dart is entered (or on an x01 bust). A ✓ tapped right after that is ignored, so nobody gets skipped. Applies to games started from now on.'
              : 'After three darts (or an x01 bust) the turn waits until you tap ✓, so you can tap ✓ every time and fix a wrong dart first. Applies to games started from now on.'
          }
        />
        <Option
          label="x01 scoring keypad"
          options={[
            { label: 'Per dart', value: 'dart' },
            { label: 'Turn total', value: 'total' },
          ]}
          value={settings.x01Entry}
          onChange={set('x01Entry')}
          hint="Which keypad an x01 game opens on. You can still switch during a game."
        />
        <Option
          label="Checkout suggestions"
          options={[
            { label: 'Show', value: true },
            { label: 'Hide', value: false },
          ]}
          value={settings.checkoutHints}
          onChange={set('checkoutHints')}
          hint="In x01, show the darts to throw to finish (for example 61 out: T15 D8) once a score of 170 or less is left."
        />
        <Option
          label="Tap the next player's side to end the turn"
          options={ON_OFF}
          value={settings.tapToPass}
          onChange={set('tapToPass')}
          hint="Tapping the scoreboard side of whoever throws next works like ✓. Turn it off if people pass the turn by accident."
        />
        <Option
          label="Keep screen on during games"
          options={ON_OFF}
          value={settings.keepAwake}
          onChange={set('keepAwake')}
          hint="Stops the screen dimming or locking while a game is open. Turn it off to save battery."
        />
        <Option
          label="Vibrate on key taps"
          options={ON_OFF}
          value={settings.haptics}
          onChange={(v) => {
            if (v) tapFeedback();
            set('haptics')(v);
          }}
          hint="A short buzz on every keypad tap, so you can feel it registered. Uses your device's touch vibration, so it does nothing if that is off in the device settings."
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 12, paddingBottom: 40 },
  hint: { color: colors.muted, marginTop: 8, marginBottom: 4, lineHeight: 20 },
});
