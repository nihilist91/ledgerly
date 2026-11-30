# Ledgerly — personal P2P debt & credit tracker (Android)

Offline-first React Native (Expo SDK 58) app for money you lend (**Owed to Me**) and borrow (**I Owe**).
All data lives on the phone in SQLite. No account, no server, no analytics.

## Features

| Area | What you get |
|---|---|
| Dashboard | Net balance card with positive/negative indicator + split bar, *Owed to Me* / *I Owe* totals, due-soon list, top balances, recent activity |
| People | Manual add (initials avatar + colour) or multi-select import from phone contacts (name, number, photo). Search + filters (Owe me / I owe / Overdue / Settled) |
| Ledger | Chat-style timeline per person: loans, repayments and notes. Each loan shows a status tag (`Active`, `Partially Paid`, `Settled`, `Overdue`), a progress bar and the remaining amount |
| Repayments | Full or partial, per loan or as a lump sum across all of a person's loans (oldest first). Balances recalculate automatically. Long-press a repayment to undo it |
| Quick-add | FAB → **Amount → Person → Direction** (+ optional note, due date, date). Typing a name that doesn't exist creates that person on the spot |
| Calculator keypad | Type `120 ÷ 3`, `450 + 75`, `(100+20)×10%` straight into the amount field, with a live result |
| Gestures | **Swipe right** on a person or loan to settle it. **Swipe left** to edit or send a reminder |
| Reminder generator | Polite WhatsApp, SMS or share message with the amount, note/date and due date filled in. Tones: Casual / Friendly / Formal. Languages: English / Français / العربية (Darija-flavoured casual & friendly, formal MSA). Editable before sending, with a shuffle for alternative wordings |
| Karma score | Private reliability score per person: 50% on-time rate, 30% payback speed, 20% current overdue debt. Comes with tiers (🏆 🤝 🌤️ 🐢) and 🔥 on-time streaks |
| Quick settle-up | When you and someone owe each other, **Net out** cancels the overlapping amount on both sides in one tap |
| Group split | Enter a bill once (with the calculator) and pick the people. Choose who paid (you or a friend), whether you're included, and equal or custom shares. Ledgerly creates the matching debts, and leftover cents land on you. Open it from the **Split** button on Home, the Split button in Quick-add, or by long-pressing **+** |
| Due-date notifications | Local notifications on the due day, then 3, 7 and 14 days late. For money you owe, you also get one the day before. Lent-money alerts open the reminder generator directly. Pick the time of day in Settings. They reschedule automatically whenever data changes (paid loans stop nagging) |
| App lock | Fingerprint, face or phone PIN/pattern to open the app. The cover also hides balances in Android's recent-apps view, and there's a 30 s grace period so the WhatsApp, share sheet and contact picker round-trips don't re-prompt |
| Languages | The whole app comes in **العربية / Français / English** (Settings → Language): every screen, notification and reminder. Arabic switches to a right-to-left layout after a one-time restart |
| Souk: shopping list | Add items any time (with quantities). Your most-bought items and common staples are one tap away. Tap to tick, and anything you don't buy stays on the list for next time |
| Souk: cash trip | "I'm taking 200 DH" → log each item and price as you buy (calculator keypad) → live *spent / left*. When you get home, enter the cash left: any gap is saved as **Not logged**. Adding forgotten items later replaces that amount |
| Price memory | Remembers what you last paid for each item (and the price per kg/L/unit when you enter a quantity) and shows ▲/▼ % changes |
| Wallet | Quick expense log with 11 categories, a month switcher, a 6-month bar chart, a category breakdown, and comparison with last month. Souk trips are counted in Food |
| Budgets | Monthly limit overall and/or per category, with a warning at 80% and when you go over |
| Bills & recharges | Rent, electricity, water, internet, phone recharge… due day each month, a one-tap **Pay**, notifications 2 days before and on the day |
| Savings jars | Goals with a target, deposits/withdrawals, progress, and a 🎉 when you reach it |
| Income | Salary (monthly) and prime (every 2 months, or any interval). Mark each one received; Wallet shows **income − spending = left this month** |
| Dart (tontine) | Contribution, members, payout, whether you already got your turn, payments left, next date and end month, with a reminder 3 days before and on the day. Payments go to the *Debts & Dart* category |
| Repeating bills | Bills can repeat monthly or every 2, 3, 6 or 12 months |
| Notes & to-dos | Notes tab: notes, checklists, tags (Personal / Work / Study / Money), pin to Home, reminders with date & time, quick to-do entry, search. Saves automatically |
| Monthly recap | On the 1st: a notification with income / spent / left. The Recap screen shows where the money went, comparison with last month, souk, debts, savings, and a share button |
| Actions in notifications | Bill and Dart reminders have a **✓ Paid** button (bills without a fixed amount open the pay sheet). Note reminders have **✓ Done** |
| Auto-backup to Telegram | Settings → bot token + chat ID → daily or weekly. A full JSON backup is sent when the app opens and a backup is due. The token is never written into backup files |
| Home-screen widget | Android widget (4×3, resizable): left this month, next payment, shopping list; taps open Wallet, Souk or a new expense |
| Backup | Export a JSON backup (full restore, merge or replace) and CSV (opens in Excel/Sheets) through the Android share sheet |
| UI | Light / Dark / System theme, mint = owed to me, coral = I owe, amber = partial/due soon. Haptics (can be turned off), Reanimated spring & entrance animations |

## Project structure

```
ledgerly/
├── app.json                 # Expo config (package id, permissions, icons, plugins)
├── eas.json                 # EAS Build profiles (preview/production → .apk)
├── assets/                  # App icon, adaptive icon layers, splash
├── scripts/logic-test.ts    # Unit tests for calculator, balances, FIFO, karma
└── src/
    ├── app/                 # Expo Router screens (file = route)
    │   ├── _layout.tsx      # Root stack, theme, gesture root, DB init
    │   ├── (tabs)/          # Home · People · Insights · Settings
    │   ├── person/[id].tsx  # Chat-style ledger for one person
    │   ├── add.tsx          # Quick-add / edit loan (3-step)
    │   ├── settle.tsx       # Full / partial repayment
    │   ├── remind.tsx       # Reminder generator
    │   ├── contact-form.tsx # Add / edit / delete person
    │   └── import-contacts.tsx
    ├── components/          # UI kit, keypad, swipe rows, ledger bubbles, cards
    ├── i18n/                # en.ts / fr.ts / ar.ts dictionaries, t(), RTL switch
    ├── db/                  # SQLite schema + migrations (v1 debts, v2 household money), repositories
    ├── lib/                 # Pure logic: ledger math, karma, calc, money, reminders
    ├── store/useLedger.ts   # Zustand store + memoised derived snapshot
    └── theme/               # Light/dark palettes
```

**Data model.** Amounts are stored as integer minor units (cents) so there are no float rounding errors.

- `people (id, name, phone, avatar_uri, color, created_at)`
- `entries (id, person_id, kind ∈ loan|payment|note, direction ∈ lent|borrowed, amount, note, date, due_date, loan_id, created_at)`. A payment points to its loan, and remaining = amount − Σ payments.

---

## Build the APK

You need **Node.js 20+** (22 LTS recommended). Pick **one** of the two routes below.

### Route A: EAS cloud build (easiest, no Android SDK needed)

```bash
cd ledgerly
npm install                     # restores node_modules (the zip ships without them)
npx eas-cli@latest login        # free Expo account
npx eas-cli@latest init         # links the project, writes extra.eas.projectId into app.json
npx eas-cli@latest build -p android --profile preview
```

- EAS generates and stores a release keystore for you. Answer **Yes** when it asks.
- When the build finishes (about 10–15 min) you get a link and QR code. Open it on your phone, download `*.apk` and install it. You may need to allow "Install unknown apps" for your browser or file manager.
- `--profile production` also produces an `.apk`. `--profile playstore` produces an `.aab` for Google Play.

### Route B: local Gradle build (fully offline after setup)

Prerequisites: **JDK 17 or 21** and the **Android SDK** (install Android Studio, or the command-line tools with `platform-tools`, `platforms;android-37` and `build-tools;37.0.0`; Gradle downloads anything missing on first run). Then set:

```bash
# Linux / macOS
export ANDROID_HOME=$HOME/Android/Sdk          # macOS: $HOME/Library/Android/sdk
export PATH=$PATH:$ANDROID_HOME/platform-tools
# Windows (PowerShell)
#   $env:ANDROID_HOME="$env:LOCALAPPDATA\Android\Sdk"
```

Build:

```bash
cd ledgerly
npm install
npx expo prebuild -p android --clean        # generates the native android/ project

cd android
./gradlew assembleRelease                    # Windows: .\gradlew.bat assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk

# or a debug build:
./gradlew assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
```

Install on a USB-connected phone (with USB debugging on):

```bash
adb install -r app/build/outputs/apk/release/app-release.apk
```

> **Signing:** out of the box, the Expo template signs `assembleRelease` with the **debug keystore**. The APK installs fine on your own phone, but you can't publish it, and you'd lose the ability to upgrade in place if you ever switch keys. For a proper key:
>
> ```bash
> keytool -genkeypair -v -storetype PKCS12 -keystore ledgerly.keystore -alias ledgerly -keyalg RSA -keysize 2048 -validity 10000
> mv ledgerly.keystore android/app/
> ```
> Add to `android/gradle.properties`:
> ```
> LEDGERLY_STORE_FILE=ledgerly.keystore
> LEDGERLY_KEY_ALIAS=ledgerly
> LEDGERLY_STORE_PASSWORD=*****
> LEDGERLY_KEY_PASSWORD=*****
> ```
> In `android/app/build.gradle`, add a `release` entry under `signingConfigs { ... }` that reads those four properties, and set `buildTypes.release.signingConfig signingConfigs.release`. Keep the keystore out of git. Re-apply this after any `prebuild --clean` (or use Route A, which handles it for you).

### Run in development

```bash
npm install
npx expo run:android          # builds a dev client onto an emulator / USB device, then hot-reloads
```

The app uses native modules (SQLite, contacts, haptics, date picker), so use a development build rather than Expo Go if Expo Go's SDK doesn't match.

## Checks

```bash
npm run typecheck   # tsc --noEmit
npx expo lint       # ESLint (eslint-config-expo, React Compiler rules)
npm test            # logic tests: calculator, balances, FIFO, karma, split, wallet/budgets/bills/prices, i18n completeness
```

## Updating an installed copy

Bump `version` / `android.versionCode` in `app.json` (already 1.2.0 / 3 in this release). The database migrates itself on first launch, so your existing debts and contacts stay and build again. Your data is kept **only if the new APK is signed with the same key** as the installed one: the same EAS project, or the same keystore on the same machine for local builds. If the keys differ, Android refuses the update; to be safe, export a JSON backup first.

## Notes & limits

- **Material You dynamic colour** (wallpaper-based) isn't wired in, because it needs an extra native module. The app follows Material 3 shapes and the system light/dark setting with its own calm palette.
- WhatsApp links use the saved number. Local Moroccan numbers (`06…`/`07…`) are converted to `+212` automatically. Change the default in `src/lib/reminders.ts → normalizePhone`.
- The currency setting is display-only (no FX conversion). The default is MAD.
