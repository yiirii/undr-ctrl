# Undr Ctrl — Handover

*Last updated 17 Dec 2026 · current version **1.8.1***

Undr Ctrl is Chloe's personal app. It combines a to-do list, a budget tracker and a Funko side-business tracker in one place, and wraps them in a light RPG: real-life progress earns XP, levels and stats. It runs as a **Windows desktop app** and as an **iPhone Home Screen app**, and the two share the same data through sync.

This file is the entry point for anyone (or any new Claude chat) picking the app up. The full design history, with every decision and exact number, is in `docs/superpowers/specs/2026-11-03-lofi-design.md` (Revs 1–27).

---

## 1. Where everything lives

| What | Where |
|---|---|
| Source code | GitHub `yiirii/undr-ctrl`, branch **`main`** |
| iPhone app (live) | https://yiirii.github.io/undr-ctrl/, served from branch **`gh-pages`** (build output only; never edit it by hand) |
| Sync and sign-in | Firebase project **`undr-ctrl-9f672`** on the free Spark plan: Firestore plus email/password Auth. Config is in `src/sync/config.ts` (not a secret). |
| Firestore security rules | `firestore.rules` |
| Laptop data | `%APPDATA%\Undr Ctrl\data.json`, plus 14 rolling daily backups next to it |
| Optional cloud backup | One file, `Undr Ctrl backup.json`, written daily to a folder Chloe picks (Google Drive for desktop) |
| Design spec / history | `docs/superpowers/specs/2026-11-03-lofi-design.md` |
| Internal codename | "lofi": the folder name, some test names and `window.__lofi` |

## 2. Installing and updating

**iPhone**
- Open the site in Safari, then Share → Add to Home Screen.
- It updates itself: each time the app comes back to the front (and every 30 minutes while it's open), it checks for a newer build and reloads quietly once nothing is open or being typed.
- A new release only needs `./scripts/deploy-web.sh`.

**Laptop (Windows)**
- Chloe installs each version **by hand** from `Undr-Ctrl-Setup.exe`, running it over the old version. Data is kept.
- The installer isn't code-signed, so Windows shows "More info → Run anyway".
- **Chloe chose manual laptop updates.** Auto-update (electron-updater) was built in 1.5.0 and then removed. Don't add it back unless she asks.
- **The installer can't be downloaded from the chat card**, because .exe files are blocked there and an iPhone can't open them anyway. Instead, put it straight into `C:\Users\justi\Downloads` through the device bridge (`device_request_folder_access`, then `device_commit_files` with the file_uuid from `SendUserFile`). Name it `Undr-Ctrl-Setup-<version>.exe`.

## 3. What the app does (as of 1.8.1)

- **To-do**
  - My Day, Planned, Lists, Habits.
  - Recurring tasks, steps inside tasks, due-date countdowns, reminders on the laptop.
  - Quick-add that understands plain phrases (`essay due fri #uni`, `12.50 lunch food tng`).
  - Focus timer that gives XP.
- **Habits**
  - Streak diamonds.
  - A minimal month calendar in each habit's panel: small numbers, with a coloured dot on done days, plus one quiet stats line.
  - Forgotten days can be filled in up to **7 days back**, for the same XP they'd have earned on the day.
- **Weight**
  - kg, weighed daily.
  - The headline is a **smoothed trend**, not the raw reading.
  - Chart: faint dots for weigh-ins, a green trend line, a dashed plan line and a goal line.
  - Pace and arrival date, a progress bar, milestone dots (one per kilo), a weigh-in streak, and a history list.
  - +5 Discipline XP for each weigh-in on the day, and +25 for each whole kilo of trend lost.
- **Money, Personal tab**
  - Tracking mode: no regular income; budget limits are suggested after 14 days of tracking.
  - Categories, in/out bars, savings goals, gentle nudges, and a monthly recap story.
  - Every entry records whether it was paid with **Cash** (dad's allowance) or **TnG** (business money).
- **Money, Business tab (Funko shop)**
  - Pieces bought one by one, with a catalogue mode for entering many quickly.
  - Sales with platforms and fees; reservations with deposits; a personal collection.
  - **Business money (TnG) balance**, with "Match my TnG" and Move money.
  - A "Sitting a while" list for stale stock.
  - In stock and My collection can be sorted A–Z, newest first or oldest first.
- **Insights:** spending trends, productivity, and a **Funko shop** tab (sell speed, best sellers, platforms).
- **Game:** six stats, a level and title, quests, achievements, and earned themes, accents and sounds.
- **Undo:** a 6-second Undo toast after most actions (Ctrl+Z on the laptop).
- **iPhone layout**
  - Bottom bar: My Day · Money · **+** · Insights · **Lv N** (a level ring that opens the "You" sheet with Profile and the other pages).
  - The **+** sheet has Sold, Bought, Reserve / Expense, Income / Task, Weight.

## 4. Chloe's standing preferences — follow these

- **Animations are part of the product.** Performance work must **never remove or weaken an animation without asking her first**. This happened once and she objected.
- **Flat colours only, no gradients.** **No "shine"** either: no highlights, sheens or light sweeps. The style is minimal, calm and premium, with playful moments only on wins. Depth comes from motion: keycap-style button presses and a jelly bounce on ticks.
- She found the first habit calendar "childish and cartoony"; keep things minimal and grown-up.
- Sound plays on key moments only. Haptics on the iPhone.
- The laptop and iPhone get the same treatment, and the laptop also gets hover effects.
- **Ask a series of questions** (multiple-choice cards work well) before building a feature, then confirm the brief.
- Plain, short explanations, no jargon. She sometimes asks for "explain like I'm a child".
- She checks on her iPhone 14 Pro Max and sends screenshots. iOS 26 blurs about 30 pt below the status bar in Home Screen apps, so keep text clear of it (`--top-clear`).
- Her email is used for sign-in only. Never send it to other services.

## 5. Architecture

- **Stack**
  - Electron 38 (desktop shell), with Vite 6, React 18 and TypeScript.
  - Zustand for state, Framer Motion for animation, Firebase 11 for sync.
  - Vitest for logic tests, Playwright for UI tests, electron-builder (NSIS) for the installer.
- **Folders**
  - `src/core/`: pure logic with no React, all unit-tested (rules, ledger, dates, recurrence, parser, money, business, wallet, weight, habitCalendar, shopStats, …).
  - `src/store/`: app state (`state.ts`), actions (`logic.ts`), undo (`undo.ts`) and the Zustand store (`store.ts`).
  - `src/sync/`: the sync model, engine and Firebase backend.
  - `src/ui/`:
    - `shell/` (App, Sidebar, PhoneNav, TaskDetail, HabitCalendar, UndoToast, webUpdate)
    - `views/` (Todo, Money, money/Business, Insights, Weight, Settings, …)
    - `motion/juice.ts` (haptics, pop, sparks, fly-to, sliding segment thumbs)
    - `styles.css`
  - `electron/`: main process (window, tray, start with Windows, file storage, backups, reminders) and preload.
  - `src/dev/seed.ts`: demo data for testing (`?reset=1&seed=demo`, development builds only).
- **Actions are pure:** `(state, ...args, now) → { state, moments }`, called through `act(...)`, or `actUndoable(label, ...)` when the action should be undoable. Moments drive the celebrations, toasts and sounds.
- **XP ledger**
  - Append-only. Every XP change is an entry.
  - Undoing marks the entry `reversed` and adds a compensating entry.
  - Stats and levels are always recalculated from the ledger, so two devices can never double-count.
- **Money** is stored as whole **sen** (integers).
- **Sync** (Rev 11)
  - Offline-first, record by record, at `users/{uid}/records/{key}`, with keys like `tasks/<id>` or `one/<field>`.
  - Each record has `updatedAt` and `deleted`. The newest wins; some single values merge by union or max; `reversed` on ledger entries merges with OR.
  - Rules allow create, or update only when newer. **Delete is never allowed**: deletions are tombstones.
  - Changes waiting to upload are kept in localStorage (`undr-sync:<uid>`).
  - **Local-only settings (never synced):** `backupFolder`, `lastCloudBackup`, `cloudBackupFailed`, `startWithWindows`, `haptics`.
  - When you add new data, add it to `src/sync/model.ts`: as a collection (`COLLS`) or a single value (`ONES`).
- **Phone performance:** pages stay alive in the background once visited (a Suspense "freeze"), tabs switch as soon as your finger touches them, and animations move only transform and opacity. Measure with `scripts/perf-tap.cjs` and `scripts/perf-frames.cjs` (production build served on :4320, CPU slowed 4×).

## 6. Game rules (key numbers)

- **Task XP:** Quick 10 / Normal 20 / Big 40, +25% if done on time. Habits multiply by ×(1 + 0.1·min(streak, 10)).
- **Levels:** stat level *s* needs 25·s·(s−1) XP; character level *L* needs 50·L·(L−1) lifetime XP.
- **Wealth**
  - Spending lowers it by 1 XP per RM; a daily allowance drip adds it back (only when there's a budget).
  - Savings deposits give +2 per RM.
  - Funkos follow the cash: buying lowers Wealth, money received raises it.
  - Personal spending paid with TnG is an owner's draw: it doesn't count as a business cost, and it doesn't change XP.
- **Weight:** +5 Discipline per weigh-in on the day; +25 Discipline per whole kilo of trend lost. Gaining never removes XP.
- Exact numbers for everything else are in spec §4 and the Revs.

## 7. Working on it

```bash
npm ci
npm run dev:web                    # http://localhost:5173  (add ?reset=1&seed=demo for demo data)
npm test                           # Vitest: 324 tests
npx playwright test                # 28 UI tests (needs dev server; npx playwright install chromium once)
VIEWPORT=phone node scripts/sweep.cjs   # taps every main action + visits every page at iPhone size
node scripts/sweep.cjs                  # same at laptop size   (both must end "PROBLEMS: 0")
```

**Testing gotchas**
- Pages that stay alive in the background are hidden duplicates, so the tests add `>> visible=true` to selectors.
- At the start of a month the recap pops up over everything. The demo data now marks last month's recap as seen, but in your own scripts, close it with `window.__lofi.getState().setUI({ recapMonth: null })`.
- Some tests depend on the date (early in a month, the current month may be empty). Write tests that don't care what day it is.
- When a process-kill pattern matches its own shell, that shell dies too (exit 144). Use the bracket trick, e.g. `pkill -f "scripts/swee[p]"`.

**Release checklist**
1. Bump `version` in `package.json`.
2. Run the Vitest, Playwright and both sweeps, and take phone and laptop screenshots and look at them.
3. `./scripts/deploy-web.sh` builds and force-pushes `gh-pages`, and iPhones pick it up by themselves.
4. `npm run dist` builds `release/Undr-Ctrl-Setup.exe` (about 125 MB). It runs `scripts/dist-win.cjs`, which **avoids Wine**: Wine crashes in Claude's cloud workspace, so the script uses electron-builder's built-in uninstaller reader instead. Run it in the background with a long timeout.
5. `xvfb-run -a node scripts/electron-smoke.cjs` should print `SMOKE OK`.
6. Commit and push `main`. Add a Rev to the spec doc.
7. Send the installer, and save it to her Downloads folder (see §2).

**Can't do from Claude's cloud workspace:** push files under `.github/workflows/` (the GitHub proxy refuses them) or create GitHub Releases (403). That's why laptop updates stay manual.

## 8. Decided against or removed (don't bring back without asking)

- **Photos of Funko pieces:** built, then dropped. "The search is fine already."
- **iPhone reminders:** "seems like a hassle."
- **Bulk asking prices:** she changes prices on the platforms and won't keep the app in step.
- **Laptop auto-update:** she prefers installing by hand.
- **The "already owned" fix for catalogued pieces' costs:** "no need".
- **Gradients, shine, and the top level strip on the iPhone.** The strip blurred under iOS 26, so the level moved into the tab bar.

## 9. Open ideas (agreed direction, not built yet)

- **Animation pass**, agreed in principle on 16 Nov but not started: "refined with playful moments", using medium bursts rather than full-screen takeovers:
  1. **Tick:** XP flies into the level ring, and the numbers roll like an odometer.
  2. **Sale:** a "SOLD" stamp for small sales; stamp plus coins dropping into Business money for RM 50+ profit or a monthly record.
  3. **Level up, "badge forge":** the level ring breaks apart and re-forms one size bigger as the new number stamps in.
  4. Sheets slide with weight and can be dragged down to close; pages slide sideways; big numbers roll digit by digit.
  - Respect the no-gradient / no-shine / minimal rules. Measure frame times before and after.
- Laptop: the habit calendar and weight page get hover reactions in the same style.

## 10. Version history (short)

| Version | Date | What changed |
|---|---|---|
| 1.0–1.1 | 3–4 Nov | First build: to-do, money, RPG, Funko business, catalogue mode, free pieces |
| 1.2.x | 5 Nov | iPhone app + sync; launch polish; speed; animations restored |
| 1.3.0 | 5 Nov | "Juice": haptics, tick effects, swipe to tick, sliding controls |
| 1.4.0 | 5 Nov | Cash vs TnG; Business money balance |
| 1.5.x | 13 Nov | Undo; Sitting a while; Funko shop insights; level moved to the tab bar; iPhone self-update |
| 1.6.x | 16 Nov | Tactile flat look (no gradients); sort stock and collection |
| 1.7.x | 25 Nov | Habit month calendar; all shine removed |
| 1.8.0 | 1 Dec | Weight tracking; minimal habit calendar |
| 1.8.1 | 3 Dec | Fill in forgotten habit days (7 days back, same XP) |
