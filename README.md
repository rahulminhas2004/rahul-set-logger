# Rahul's Workout Set Logger

A fast, offline-first mobile workout, bodyweight, and meal log for the eight-week Upper/Lower A/B/C program. [Open the app](https://rahul-set-logger.netlify.app).

## Features

- **Smart gym logging:** Opens on today's scheduled day (Mon–Sat). Tap any set number (`1`, `2`, `3`) to mark **Warm-up (`W`)** or **Drop (`D`)** sets (warm-ups are excluded from working-set volume and counts). Optional **RIR (0–4)** effort column in Settings.
- **Live PRs & double-progression cues:** Automatically detects estimated 1RM / rep PRs (`🏆 PR`) against prior History, suggests your next progression target based on each exercise's rep range, and offers 1-tap **Copy last** and **Fill weight** shortcuts.
- **Machine taken? 1-tap Swap:** Every exercise includes planned backup swaps (`⇄ Swap`) that preserve the slot's sets and rest targets.
- **Rest timer, Wake Lock & Plate Calculator:** Live target-rest progress bar with optional sound chime + loud-gym green screen flash, Screen Wake Lock, and a metric barbell / per-side plate calculator.
- **Bodyweight & Meals:** Daily meal ticks and notes with a Prev/Next day switcher, synced live to History, plus morning bodyweight check-ins with a 7-entry rolling average and trend curve.
- **Progress Dashboard & Exports:** 84-day activity heatmap, weekly muscle-group set coverage bars, lifetime tonnage, inline SVG e1RM strength curves, full JSON backup/restore, and **CSV spreadsheet export**.

## Logging rules

- Use kg per set (up to 1,000 kg), including decimals like `12.5` or `12,5 kg`, and per-side loads like `50/side`. Enter `BW` for bodyweight (or leave blank on BW exercises), `+5` / `BW+5` for added load, and `BW-5` for assistance.
- Volume is entered kg × reps across working sets. It excludes warm-ups, body mass, assistance, and timed carries, and does not double per-side loads.
- Active workout time and average rest ignore idle gaps longer than 45 minutes.

## Development & Regression Tests

This is a zero-dependency static PWA. Run `python3 -m http.server 8000 --bind 127.0.0.1` from the project directory and open [localhost](http://127.0.0.1:8000).

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node --test logger.test.cjs
```

Set `CHROMIUM_PATH` to use an existing Chromium executable. `netlify.toml` publishes the project root while blocking public downloads of `logger.test.cjs`, `README.md`, and `netlify.toml`.
