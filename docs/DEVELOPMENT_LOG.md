# Dart Scoreboard — development log

An indexed record of how this app came to be, kept so future work (by a
person or an AI assistant) can find the reasoning behind each decision,
the bugs that bit and why, and the workflow that runs it. Commit hashes
refer to this repository's `main` branch.

## Contents

1. [Origins and where the code lives](#1-origins-and-where-the-code-lives)
2. [Architecture in one page](#2-architecture-in-one-page)
3. [Game rules as implemented](#3-game-rules-as-implemented)
   - 3.1 [x01 (301 / 501 / 701)](#31-x01-301--501--701)
   - 3.2 [Cricket](#32-cricket)
   - 3.3 [Shanghai](#33-shanghai)
   - 3.4 [Doubles (teams of two)](#34-doubles-teams-of-two)
   - 3.5 [Checkout suggestions](#35-checkout-suggestions)
   - 3.6 [Ending a turn (1.2.0)](#36-ending-a-turn-120)
4. [Feature timeline (by commit)](#4-feature-timeline-by-commit)
5. [Bugs, causes, and lessons](#5-bugs-causes-and-lessons)
6. [UI conventions decided along the way](#6-ui-conventions-decided-along-the-way)
7. [Development workflow](#7-development-workflow)
   - 7.1 [Running on a phone from a Chromebook](#71-running-on-a-phone-from-a-chromebook)
   - 7.2 [Checks before pushing](#72-checks-before-pushing)
   - 7.3 [Visual verification without a device](#73-visual-verification-without-a-device)
   - 7.4 [Building installable apps](#74-building-installable-apps)
8. [Release status](#8-release-status)
9. [Ideas not yet built](#9-ideas-not-yet-built)

---

## 1. Origins and where the code lives

- The app was first scaffolded as a subfolder (`darts-app/`) of an
  unrelated repository, then moved to its own repository,
  `wolfwolfywolf/Dart_Scoreboard`, with the app at the root (`57a5d19`).
- The template's Expo `LICENSE` file was removed since it carried Expo's
  copyright, not this project's (`95b133a`).
- Stack: Expo SDK 57, React Native 0.86, TypeScript. No navigation
  library; `App.tsx` switches screens by state. Persistence is
  AsyncStorage. Fonts load at runtime via `expo-font` so Expo Go works.

## 2. Architecture in one page

- **A game is a setup plus an append-only event log.** `src/game/x01.ts`,
  `cricket.ts` and `shanghai.ts` each export a pure `replay(setup, events)`
  that rebuilds the full state. Undo is "drop the last event". History
  stores the events, so every past game can be re-derived exactly.
- Events: x01 has `dart` and `total` (a whole turn as a number, with
  `darts` used on a checkout). Cricket and Shanghai have `dart` and
  `endTurn` (the ✓ key; unentered darts are recorded as misses).
- `src/game/replay.ts` holds the type guards (`isX01Game`, etc.) and
  `isGameFinished` / `gameWinner`, used by `App.tsx` and history.
- `src/game/checkout.ts` + `checkoutChart.ts`: finder and the standard
  170→2 chart (validated by a test that every entry adds up and ends on a
  double).
- `src/layout.ts`: `useLayout()` gives `isWide`, `isLandscape`,
  `twoPane` (wide *and* landscape), `contentWidth`; `keyHeightFor()`
  sizes keypad keys to the space left.
- Screens in `src/screens/`, shared pieces in `src/components/`
  (`DartKeypad`, `TotalKeypad`, `Chalkboard`, `Stats`, `ui`).
- Tests: `npm test` runs `src/game/logic.test.ts` with Node's test runner
  via `tsx`. `npm run typecheck` runs `tsc`.

## 3. Game rules as implemented

### 3.1 x01 (301 / 501 / 701)

- Double-out or straight-out. Bust when the score would go below zero,
  land on 1 (double-out), or reach zero without a double (double-out).
  A bust restores the turn's starting score and scores 0 for the turn.
- First to N legs (1, 2, 3, 5). Leg starter rotates by leg number.
- Two entry modes: per dart, or turn total. On a total that checks out,
  the app asks how many darts were used when more than one count is
  possible, so averages stay right.
- Stats: three-dart average, 100+/140+/180 counts, highest checkout,
  best leg (fewest darts).

### 3.2 Cricket

- Numbers 20–15 and Bull. Single/double/triple = 1/2/3 marks; double
  bull = 2 marks. Three marks closes a number.
- Three scoring options (setup):
  - **Points**: hits on a number you've closed score its value while any
    opponent still has it open. Win: all closed and points ≥ everyone.
  - **No points**: extra hits do nothing; first to close everything wins.
  - **Cut-throat**: hits on your closed number give its value to every
    opponent still open on it. Win: all closed with the *lowest* score.
- ✓ key ends a turn; missing darts count as misses so marks per
  round is honest. See §3.6 for when a turn ends by itself.

### 3.3 Shanghai

- Setup: tick any set of numbers from 1–20 plus Bull (quick picks 1–7,
  1–9, 1–20). One round per number, lowest to highest.
- Only the round's number scores: single = value, double = 2×,
  triple = 3×; Bull = 25 or 50.
- A single, double and triple of the number in one turn, in any order,
  is a Shanghai and wins immediately. On Bull: two 25s and one 50.
- No elimination. Highest total after the last round wins; ties are
  reported as ties.

### 3.4 Doubles (teams of two)

- Players are paired in the order added (1&2, 3&4 …). Each team shares
  a score; teammates alternate throws, and the alternation carries across
  legs so nobody throws twice running for their team.
- Stats are kept per team and per teammate (`memberStats`).

### 3.5 Checkout suggestions

- With a full turn, the standard chart route is shown (170: T20 T20 Bull,
  61: T15 D8, 41: 9 D16 …). With fewer darts, a search finds what is still
  possible (110 with two darts: T20 Bull).
- **The plan sticks**: if the thrower hits the suggested dart, the line
  continues that route (121 → T20 → "T11 D14") instead of re-planning
  for the new score. A miss re-plans. Up to two alternatives are listed.
- The double-out chart screen lists only finishable scores, from the
  score still needed downward, in as many columns as the screen allows.

### 3.6 Ending a turn (1.2.0)

- Each setup carries `autoEndTurn`, copied from Settings when the game
  starts (also on a rematch), so a game in history always replays the same
  way. Missing (games from before 1.2.0) means `true`, the old behaviour.
- `autoEndTurn: false` (the default from 1.2.0): after the third dart, and
  on an x01 bust, the state has `turnOver: true` and waits for an
  `endTurn` event (✓ or tapping the next side). x01 also has `bust: true`
  while a bust is held; the score is already restored. A checkout, a
  Cricket win and a Shanghai still end things at once. If a dart or total
  does arrive on a held turn, the replay closes the turn first and gives
  it to the next thrower. The keypads lock (only ✓ and Undo) meanwhile.
- x01 gained an `endTurn` event (✓ key in per-dart mode, and tapping the
  next card): darts not entered count as thrown misses, the same as the
  older `total: 0` pass, which still replays.
- Guard (`src/turnGuard.ts`, all games, either setting): an empty
  end-turn (✓, tapping the next side, or Enter with nothing typed) within
  2.5 s of any turn ending is ignored. That was the "double skip": people
  used to tapping ✓ after every turn tapped it after an automatic pass,
  which ended the next player's turn as three misses.

## 4. Feature timeline (by commit)

| Commit | What |
|---|---|
| `95b133a` | Initial app: x01, Cricket, per-dart and total entry, checkout hints, history, stats. Template licence removed. |
| `57a5d19` | Package renamed for its own repo. |
| `97881d0` | Renamed to *Dart Scoreboard*; doubles added. |
| `49fc9ea` | Dartboard app icon set (generated by `scripts/make-icons.py`); "Treble" → "Triple"; 25 key removed, Bull follows the multiplier; Bull/Miss/Undo join the number grid. |
| `c2c9246` | Double lights up light blue (red reserved for destructive actions); x01 scoreboard fits 3 in a row and 4+ in rows of two. |
| `b1b4cf8` | Double-out chart screen; in-game hint uses standard routes. |
| `e8aa788` | Tablets and rotation: two-pane landscape, capped-width portrait, height-aware keys; web renderer added for previews. |
| `da30c05` | `@expo/ngrok` made a dev dependency so tunnel mode works out of the box. |
| `8292b0f` | Landscape fixes: chart button no longer pushed off-screen; Cricket board fills the left pane. |
| `df1d413` | Chalkboard scoreboards with chalk fonts; keys sized from measured layout. |
| `706e940` | Fix: chalkboard collapsed to zero height on phones (see §5). |
| `887c59f` | Fix: x01 cards wrapping on fractional-width screens (see §5); MPR removed from the Cricket board. |
| `6f65f39` | Cricket scoring option: points / no points. |
| `efbf69f` | Cut-throat Cricket. |
| `88237d9` | Long-press a name to rename or delete (game list and remembered names). |
| `4ec8e43` | "Created by WolfysPub.com" credit on the title screen. |
| `5be5767` | Fix: invisible name field in the edit sheet (see §5). |
| `1324aa8` | Adaptive chart (no bogeys, from the score needed, more columns); live checkout line under the chart button. |
| `32ee2c0` | Checkout plan continues through the turn; alternatives shown. |
| `2e6f772` | ✓ key to end a Cricket turn early. |
| `da4c49c` | Keypad labels never change with the multiplier (15 stays 15, Bull stays Bull). |
| `91e7b6e` | Shanghai. |
| `73a1863`, `82c0f3d` | Shanghai scoreboard tidied; "X to throw" line added for consistency. |
| `8ad9ecb`, `cee684c` | This development log. |
| `68453b1`, `8314b89` | Google Play prep: package `com.wolfyspub.dartscoreboard`, `eas.json`, privacy policy, listing text, store graphics; copy matched to the developer name WolfysPub Games. |
| `b5204d0`, `4eb9345`, `3d45b7e`, `5e7224d` | WolfysPub.com site in `site/` (landing, privacy, support); support email; pages as folders for clean URLs. |
| `bc5bb09` | Linked to EAS (`extra.eas.projectId`). |
| `e9858f9`, `982cb22` | Submission status logged; project `CLAUDE.md`. |
| (launch follow-ups PR) | Launch follow-ups: unused template permissions blocked, `npm run version:bump`, update and release-notes process in `docs/PLAY_STORE.md`, Markdown privacy policy matched to the published page. |
| (tap-to-pass PR) | Version 1.1.0: tap the next side of the scoreboard to end the turn, like the ✓ key (x01 commits a typed total or scores 0 for the darts left). |
| (cricket-center PR) | Cricket with two sides: numbers column in the middle, one side's marks and score either side (part of 1.1.0). |
| (cricket-lines PR) | Cricket: chalk line between rows; mark cells stretch to the row so the active column's highlight is unbroken (part of 1.1.0). |
| (rules PR) | Rules screen: a round "i" in the header of the home, setup and game screens opens how each game is played and scored (Basics, x01, Cricket, Shanghai tabs), on the current game's tab (part of 1.1.0). |
| (rules PR, 2nd commit) | Bigger "X to throw" on every game, above the keypad on tablet landscape; border around the active Cricket column (part of 1.1.0). |
| (gold-outline PR) | Bold gold outline (`chalk.gold`) around the side that's throwing in x01, Shanghai and Cricket, replacing the thin pale-yellow border (part of 1.1.0). |
| (exit-app PR) | Home screen "Exit app" button (Android only), with a confirmation that notes a game in progress stays saved (part of 1.1.0). |
| (iOS support PR) | iOS target: export-compliance flag, `expo-system-ui` for the dark root view, keyboard-safe setup screen, GitHub Actions (checks + macOS simulator build), `docs/APP_STORE.md`. |
| (settings PR) | Version 1.2.0: Settings screen; the turn waits for ✓ after three darts unless set to pass automatically; x01 ✓ key; empty ✓ right after a turn ends is ignored; x01 keypad default, checkout suggestions, tap-to-pass, keep-awake and key vibration options. |
| (keep-awake PR) | Screen stays on while a game is open (`expo-keep-awake`, `KeepScreenOn` in `App.tsx`); normal sleep returns on leaving the game (part of 1.1.0). |

## 5. Bugs, causes, and lessons

- **Chalkboard rendered as an empty frame on Android/iOS** (`706e940`).
  The slate used `flex: 1` inside a parent with no fixed height. Browser
  flexbox sizes that to content; Yoga (native) resolves it to zero, and
  `overflow: hidden` clipped everything. *Lesson:* never `flex: 1` a
  child of an auto-height column on native. Verified with the
  `yoga-layout` package in Node before pushing the fix.
- **Edit-sheet text field invisible** (`5be5767`). Same cause: a shared
  input style carried `flex: 1` meant for a row layout.
- **x01 cards wrapping into a grid on the Pixel 7** (`887c59f`). Card
  widths were computed from the window width, which is fractional
  (411.43 pt); rounding overflowed the row by a hair. *Fix:* explicit rows
  whose cards share width by flex; no width arithmetic.
- **"Double out chart" button vanished in landscape** (`8292b0f`). The
  bottom-anchored keypad column overflowed and pushed the top of the
  column off-screen. *Fix:* size keys from the measured scoreboard height
  and put the mode switch and button on one row in landscape.
- **Metro "Failed to get the SHA-1" after `git pull`**: the dev server was
  still running while `npm install` replaced files. *Fix:* stop the
  server, `npx expo start --tunnel --clear`.
- **`git pull` refused (package.json modified)**: a local
  `npm install --save-dev` on the Chromebook had edited the manifest.
  *Fix:* make the package a real dependency in the repo; on the device
  `git checkout -- package.json package-lock.json` then pull.
- **Fonts**: the Fredericka the Great export is `FrederickatheGreat_400Regular`
  (lower-case "the"). Custom fonts on Android must not be combined with
  `fontWeight`; use the family alone.
- **Dashed borders** render badly on Android; use solid faint lines.
- **`permissions: []` no longer strips template permissions** (found
  2026-10-15, after the first upload). On SDK 57, `npx expo prebuild`
  still emitted READ/WRITE_EXTERNAL_STORAGE, SYSTEM_ALERT_WINDOW and
  VIBRATE, which the app never uses and which contradict the privacy
  policy. *Fix:* list them in `android.blockedPermissions` (applies to
  EAS builds, not Expo Go). *Check:* copy the repo to a scratch folder,
  run `CI=1 npx expo prebuild --platform android --no-install` there and
  grep `uses-permission` in `android/app/src/main/AndroidManifest.xml`;
  only INTERNET should remain without `tools:node="remove"`.
- **iOS doesn't resize for the keyboard.** The setup screen's add-player
  field and the edit-player sheet were hidden behind it on small iPhones.
  *Fix:* `automaticallyAdjustKeyboardInsets` on the setup ScrollView; the
  sheet's backdrop is a `KeyboardAvoidingView` (`padding`, iOS only) holding
  a ScrollView whose content is `flexGrow: 1` and centred, so in phone
  landscape the sheet scrolls instead of running off the top. Checked with
  `yoga-layout` at iPhone SE, iPhone 15, landscape and iPad sizes.
- **White root view on iOS**: without `expo-system-ui`, `backgroundColor`
  in `app.json` is ignored on iOS (prebuild warns), so a white edge shows
  during rotation and keyboard animation.
- **`npm audit fix --force` wrecked the install** (2026-10-14). It
  "fixed" audit warnings by downgrading Expo 57 → 44 and React Native
  0.86 → 0.72, which cannot run the app. Recovery:
  `git checkout -- package.json package-lock.json && rm -rf node_modules
  && npm install`. The audit warnings are in build-time tooling pinned by
  Expo and are not a risk to the app on a phone. Never use `--force`;
  treat `npm audit`, `npm fund` and "new npm available" as informational.

## 6. UI conventions decided along the way

- Keypad: multiplier row Single / Double (light blue) / Triple (amber);
  labels never change with the multiplier. Bull follows the multiplier
  (25 / 50; disabled under Triple). Miss and Undo look like number keys.
  Red is reserved for destructive actions (End game, delete).
- Scoreboard (x01, Shanghai): chalkboard cards; 1–2 players in a row,
  3 in a compact row, 4+ in rows of two. Cricket: chalkboard grid; with
  two players or teams the numbers (20 down to Bull) run down the middle
  with one side's column left and the other right, with 3+ the numbers are
  on the left and every column follows. A chalk line (`chalk.line`)
  separates the number rows. Active
  player/team in yellow chalk; in doubles the teammate on the oche has an
  arrow. Marks per round is *not* shown on the board (only in stats).
- Under the cards: three dart slots for the current turn, then "X to throw"
  (`ThrowerLabel`, name large) on its own line; x01 puts the last turn's
  result to its right. Side by side (tablet landscape) the label moves to
  the keypad pane, large and centred directly above the keys, and the key
  sizing reserves `THROWER_LABEL_LARGE_HEIGHT` for it.
- Cricket: the side that's up gets a yellow chalk border around its whole
  column, like the active x01/Shanghai card. The column is a stack of row
  cells, so the border is one absolutely positioned overlay placed from the
  measured heading cell (`onLayout`), not per-cell borders (which would
  break at every row line).
- Tapping the side of whoever throws next (their x01/Shanghai card, or
  anywhere in their Cricket column) ends the current turn exactly as ✓
  would: darts entered stand, the rest are misses. In x01 it enters the
  typed total if Turn total has one, else an `endTurn` event (before
  1.2.0, when x01 had no ✓ key, a `total: 0`). Can be turned off in
  Settings. Tapping the
  active side, or anyone else in a 3+ player game, does nothing, so a
  stray tap can't skip a player; Undo reverses a pass like any entry.
- Landscape on a wide screen: scoreboard left, keypad right (fixed width
  360–460). Portrait tablets: stacked, centred, max width 720.
- Rules: the round "i" button (`InfoButton`, via `Screen`'s `onInfo`) on
  the home, setup and game screens opens `RulesScreen`, on the tab for the
  game in hand. It is shown in place of the screen (like the checkout chart)
  so the game screen keeps its state; Android back closes it. The text in
  `RulesScreen.tsx` must follow §3 and `src/game/*.ts` when a rule changes.
- Names: long-press to edit or delete; renaming in a game also fixes the
  remembered name.
- Settings (1.2.0): a round gear beside the "i" on the home screen
  (`GearButton`) opens `SettingsScreen`. Values live in `src/settings.tsx`
  (`Settings`, defaults, `withDefaults` for values saved by older versions),
  stored under `darts:settings`, and reach screens through
  `SettingsProvider` / `useSettings()`. Each option is a two-way
  `Segmented` with a line of explanation. Options and defaults: end turn
  after 3 darts (off: wait for ✓), x01 keypad (Per dart), checkout
  suggestions (show), tap the next side to end the turn (on), keep screen
  on (on), vibrate on key taps (on).
- Vibration: `Key` wraps every press with `useTap()`. On Android it calls
  `expo-haptics` `performAndroidHapticsAsync(Virtual_Key)`, which uses
  `View.performHapticFeedback`. That needs no `VIBRATE` permission, which
  stays in `blockedPermissions` (checked in a prebuild manifest:
  `tools:node="remove"`). It also follows the phone's own touch-feedback
  setting. Don't switch to `impactAsync` / `Vibration` on Android without
  unblocking `VIBRATE`, or they fail.

## 7. Development workflow

### 7.1 Running on a phone from a Chromebook

In the ChromeOS Linux terminal (Node 22 and git installed via apt/NodeSource):

```sh
cd ~/Dart_Scoreboard
git pull
npm install          # only needed when package.json changed
npx expo start --tunnel
```

Tunnel mode is required because the Linux container is behind its own
network. It needs an Expo account: a personal access token in
`EXPO_TOKEN` (set in `~/.bashrc`), or `npx expo login` if the account has
a password. Never paste tokens into chat; revoke and re-issue if one is
exposed. If port 8081 is busy, `pkill -f "expo start"` or accept 8082.
Scan the QR code with Expo Go on the phone.

The repository is private; cloning needs a GitHub fine-grained token as
the password (`git config --global credential.helper store` remembers it).

### 7.2 Checks before pushing

```sh
npm run typecheck
npm test
npx expo export --platform android --output-dir /tmp/export   # bundles with Metro
```

GitHub Actions runs the same three plus an iOS bundle on every PR and push
to `main` (`.github/workflows/checks.yml`). `.github/workflows/ios-build.yml`
generates `ios/` and compiles an unsigned Release build for the iOS
Simulator on a macOS runner; it runs only when `app.json`, `eas.json`,
`package*.json`, `assets/` or the workflow change (macOS minutes cost 10×),
or by hand from the Actions tab. To check the generated iOS project
locally on Linux: `npx expo prebuild --platform ios --no-install` in a
scratch copy (it writes `ios/` and edits nothing tracked except, at most,
`package.json` scripts).

For any new layout structure, sanity-check the flex tree with the Yoga
engine (`yoga-layout` from npm) rather than trusting a browser render.

### 7.3 Visual verification without a device

`npm run web` runs the app in a browser (react-native-web). During
development a Playwright script seeded a game into `localStorage`
(`darts:current-game`) and screenshotted phone, phone-landscape, iPad
portrait and iPad landscape. Good for proportions and layout; **not** a
substitute for native (see §5).

### 7.4 Building installable apps

The public website (landing page, privacy policy, support) lives in
`site/` and deploys to Vercel with Root Directory `site`.
App Store publishing is in `docs/APP_STORE.md` (no Mac needed: EAS builds
and signs in the cloud; needs an Apple Developer account).
Play Store publishing is covered step by step in `docs/PLAY_STORE.md`
(package name `com.wolfyspub.dartscoreboard`, `eas.json` profiles, privacy
policy in `docs/PRIVACY_POLICY.md`, store graphics in `store/`).

EAS Build (`eas build --platform android --profile preview` for an APK;
`--platform ios` needs an Apple developer account). The identifiers
`com.wolfyspub.dartscoreboard` in `app.json` are permanent. Releasing an
update (version bump with `npm run version:bump`, release notes, build,
upload) is in `docs/PLAY_STORE.md` → Updates. Icons regenerate with
`python3 scripts/make-icons.py` (needs Pillow).

## 8. Release status

- 2026-10-14: Google Play developer account created (personal, developer
  name WOLFYSPUB GAMES). Website live at https://wolfyspub.com on Vercel
  (Root Directory `site`); privacy policy at
  https://wolfyspub.com/dart-scoreboard/privacy. EAS project linked
  (`@wolfwolfywolf/dart-scoreboard`); first production bundle built with
  an EAS-managed keystore, version code 2.
- 2026-10-15: App created in Play Console as `com.wolfyspub.dartscoreboard`,
  listing and questionnaires completed, bundle uploaded to Internal
  testing with first-release notes. Awaiting Google's initial review.
  Next: tester opt-in, closed test (12 testers / 14 days), production
  access, then swap the Google Play "coming soon" badge on the website for
  the store link.
- 2026-10-15: Launch follow-ups (blocked unused
  permissions, version bump script, release notes section). The website
  stays unchanged until Play approves the app. The blocked permissions take effect from the next production
  build; the bundle under review still declares them.
- 2026-10-15: Version 1.1.0 prepared (tap the next side to end the turn);
  release notes in `docs/PLAY_STORE.md`. Not built or uploaded yet.
- 2026-10-15: Cricket numbers moved to the centre for two-sided games;
  rides along in 1.1.0 (no extra version bump).
- 2026-10-15: Chalk lines between the Cricket rows; also in 1.1.0.
- 2026-10-15: Rules screen (the "i" button); also in 1.1.0.
- 2026-10-16: Bigger thrower name and the Cricket active-column border,
  from testing on a tablet in landscape; also in 1.1.0.
- 2026-10-15: Exit app button on the home screen (Android only: Apple
  rejects iOS apps that quit themselves, and the web can't close its tab);
  also in 1.1.0. Calls `BackHandler.exitApp()`, the same as Back on the
  home screen; the current game is already saved after every dart.
- 2026-11-14: The thin yellow border on the side that's up was easy to
  miss, so it is now a bold gold outline in every game; also in 1.1.0.
  On x01/Shanghai cards it is an absolute overlay (`ActiveOutline`) so the
  card's contents don't shift when the turn changes (checked in yoga).
- 2026-10-16: wolfyspub.com became a studio front page with a card for
  each product (Dart Scoreboard, OZZI Golf, Football Pool Manager, Wolfy's
  Derby). The Dart Scoreboard landing moved to `/dart-scoreboard`;
  Wolfy's Derby (a physical board game, not yet manufactured) has its own
  page at `/wolfys-derby` built from `docs/WOLFYS_DERBY_BRIEF.md`: no buy
  button or price until it is for sale, and no Kentucky Derby cues;
  the privacy and support URLs did not change. When Play approves the
  app, update both the badges on `/dart-scoreboard` and its card on `/`.
- 2026-10-17: Wolfy's Derby page matched to the revised rules sheet
  ("Horses Nobody Drew", never "riderless"; three-way photo finish; Long
  Odds house rule; If You Are Teaching).
- 2026-11-22: Wolfy's Derby Premium Edition on sale ($56.99, buy button to
  The Game Crafter); Standard Edition ($20.99) shown as coming soon with an
  email notify link and no launch date. New brief replaces the old one in
  `docs/WOLFYS_DERBY_BRIEF.md`; the how-to-play text still follows the
  current rules sheet image ("Horses Nobody Drew"), which is more detailed
  than the brief's summary. `box-back.jpg` removed.
  Same day, WOLFY sent the Standard Edition listing
  (thegamecrafter.com/games/wolfy-s-derby-standard-edition), so both
  editions now have buy buttons; this overrides the brief's "coming soon".
- 2026-12-24: Wolfy's Derby prices now Premium $57.99 (new buy link
  /games/wolfy-s-derby-premium-edition) and Standard $22.99; horses are
  drawn from a cloth draw bag in both editions; both rules sheets replaced.
- 2026-10-15: iOS target added (bundle ID `com.wolfyspub.dartscoreboard`,
  iPad supported). Simulator build compiles in CI. Next: Apple Developer
  Program enrolment (individual vs organization decides the seller name),
  then the steps in `docs/APP_STORE.md`.
- 2026-12-12: The screen no longer dims or locks during a game (asked
  for by WOLFY, whose tablet timed out between turns); also in 1.1.0.
  `App.tsx` mounts `KeepScreenOn` (`useKeepAwake`) only on the game route,
  so home, setup and history sleep normally. Android uses the window's
  `FLAG_KEEP_SCREEN_ON`, which needs no permission. Expo already keeps the
  screen awake in development, so this can't be seen in Expo Go via
  `--tunnel`; it shows in an EAS build. Release notes were trimmed to fit.

- 2026-12-30: Version 1.2.0 prepared: Settings screen, and the turn now
  waits for ✓ after three darts by default (asked for by WOLFY after
  testers kept skipping the next player by tapping ✓ after an automatic
  pass). Release notes in `docs/PLAY_STORE.md`. 1.1.0 (version code 3) is
  in Closed testing review, so 1.2.0 is a separate build.

## 9. Ideas not yet built

- Optional round-by-round view or a win/loss record per player across
  history.
- Sound or haptic feedback on 180s and Shanghais.
- Optional "who throws first" choice or a bull-off at setup.
- Round the Clock / Killer as further games; the event-log engine pattern
  makes each a new `src/game/*.ts` plus a screen.
