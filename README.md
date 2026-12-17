# Sudoku & Math Sudoku (macOS, Android & iPhone)

A simple, fast cross-platform Sudoku app built with Expo (React Native + TypeScript) — runs and builds **100% locally** for macOS, Android, iPhone, and Web.

## Features
- **Classic Sudoku** — Unique-solution puzzles across **Easy**, **Medium**, **Hard**, and **Expert**.
- **Math Sudoku (Killer Sudoku)** — Contiguous color-coded sum cages where cells add up to the corner target number with no duplicates inside a cage, across all 4 difficulty levels, plus a live **Cage Sum Helper**.
- **Instant Mistake Check (with Toggle)** — Immediately flags wrong entries against the solution (or switch to `Rules Only` in the top bar for paper-style play).
- **Scoreboard, Ranks & Rewards** — Live score & combo multiplier, 1–3 star ratings, player ranks (`Novice` → `Grandmaster`), win streaks, top 10 runs, and 10 unlockable badges.
- **Kid-Friendly Celebrations & Responsive Layout** — Glitter bursts & encouraging banners on completed rows, columns, boxes, and Math cages, multi-burst fireworks on full solve, and a responsive 2-column desktop / 1-column mobile layout.
- **Helpers** — Pencil notes (auto-prunes peer notes), Undo, Erase, Hint, Remaining digit counts, Pause/Resume timer, and Auto-Save/Resume.

## Local Build Commands (All Platforms)
Run from `sekarbala123/sudoku-app`:

| Platform | Command | Output |
| :--- | :--- | :--- |
| **macOS (`.app`)** | `npm run build:macos` | `release/Sudoku & Math.app` (double-click to run) |
| **Android (`.apk`)** | `npm run build:android` | `release/Sudoku & Math.apk` (install on any Android phone) |
| **Android Play Store (`.aab`)** | `npm run build:android:aab` | `release/Sudoku & Math.aab` (upload to Google Play Console) |
| **iPhone Simulator (`.app`)** | `npm run build:ios:sim` | `release/Sudoku & Math (iOS Simulator).app` |
| **iPhone / App Store (`.xcarchive`)** | `npm run build:ios` | `release/SudokuAndMath.xcarchive` (open in Xcode Organizer to sign/export `.ipa`) |
| **Offline Web App (PWA)** | `npm run build:pwa` | `dist/` (preview locally with `npm run serve:pwa`) |

## Dev Mode & Quick Launch
- **Mac app:** `open "release/Sudoku & Math.app"`
- **iPhone / Android live dev:** `npm start` (scan QR with Expo Go), `npm run ios`, or `npm run android`
- **Web browser:** `npm run web`

## Tests & Typecheck
```bash
npm run typecheck
npm test
```
