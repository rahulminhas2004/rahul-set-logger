# Rahul's Workout Set Logger

A fast, offline-first mobile workout, bodyweight, and meal log for an open-ended push/pull/lower program focused on arms and back. [Open the app](https://rahul-set-logger.netlify.app).

## Features

- **Program:** Every week trains biceps and triceps at 28 sets each and back at 24, over seven days: Pull, Lower 1, Push, Arms 1, Push & Pull, Lower 2, Arms 2. There is no last week. Pull Day has back and biceps, Push Day has chest, shoulders and triceps, and Push & Pull Day has both. Sessions go from big lifts to small ones, with arms last on lifting days.
- **Smart gym logging:** Sessions follow their order, not the weekday. Each new day opens on the one after your last saved session (Arms Day 2 leads to the next week, and a new program starts again at week 1 with old workouts kept in History). **Finish** saves the workout to History by itself, and tapping it again after more sets or edits updates the same entry. A workout with unsaved sets stays on screen until you save or clear it. Tap any set number (`1`, `2`, `3`) to mark **Warm-up (`W`)** or **Drop (`D`)** sets (warm-ups are excluded from working-set volume and counts). Optional **RIR (0–4)** effort column in Settings.
- **Live PRs & double-progression cues:** Marks the best set of an exercise as a `🏆 PR` when it beats everything logged on earlier dates, including earlier programs. Suggests more load only after every planned set reaches the top of its rep range at one weight. **Copy weights** and **Fill** only touch sets that are not ticked.
- **Machine taken? 1-tap Swap:** Every exercise includes planned backup swaps (`⇄ Swap`) that keep the slot's sets and rest targets. Ticked sets stay under the exercise they were done on, and only the remaining sets move.
- **Rest timer, Wake Lock & Plate Calculator:** Live rest timer that stops by itself at the exercise's target rest (the lower end of a range), so lifting time isn't counted, with optional sound chime + loud-gym green screen flash, Screen Wake Lock, and a metric barbell / per-side plate calculator.
- **Bodyweight & Meals:** Daily meal ticks, one-tap **Log all** with undo, and notes with a Prev/Next day switcher, synced live to History, plus morning bodyweight check-ins with a 7-entry rolling average and trend curve.
- **Edit past workouts:** Tap **Edit** on a History entry to correct it, or **Start a new workout** to log that session again.
- **Works on weak signal:** Opens from the copy saved on the phone, checks for a new version in the background, and offers **Update now** when one is ready.
- **Progress Dashboard & Exports:** 84-day activity heatmap, weekly muscle-group set coverage bars, lifetime tonnage, inline SVG e1RM strength curves, full JSON backup/restore, and **CSV spreadsheet export**.

## Online copy

History has an optional **Online copy for your coach** card. After the code is entered once, the app sends the whole log (workouts, drafts, meals and bodyweight) to `/api/log`: about 10 seconds after a change, at most every two minutes, and when the phone locks. Offline changes are sent later. The log on the phone stays the original.

- `netlify/functions/log.mjs` stores it in the private Netlify Blobs store `training-log`. If a shorter log arrives, for example from a wiped phone, the fuller one is kept under `before/`.
- The code is the site's `LOG_CODE` environment variable. Changing it needs a new publish. Never commit it.
- To read the log: `curl -H "Authorization: Bearer $LOG_CODE" https://rahul-set-logger.netlify.app/api/log`

## Logging rules

- Use kg per set (up to 1,000 kg), including decimals like `12.5` or `12,5 kg`, and per-side loads like `50/side`. Enter `BW` for bodyweight (or leave blank on BW exercises), `+5` / `BW+5` for added load, and `BW-5` for assistance. On an assisted machine, enter the help shown on the stack (`20` is logged as `BW-20`).
- Ticking a set with a blank weight logs the grey weight shown in the box.
- Volume is entered kg × reps across working sets. It excludes warm-ups, body mass, assistance, and timed carries, and does not double per-side loads.
- Active workout time and average rest ignore idle gaps longer than 45 minutes. If you tap Finish more than 5 minutes after your last set, the workout ends at that set.

## Storage

The log lives in the browser's storage, which Safari limits to about 5 MB. It is saved as plain ASCII, and a saved workout's session page is dropped after 28 days because History holds the same sets. In testing, three years of full weeks fit. Beyond that, export a backup and delete the oldest History.

## Development & Regression Tests

The app itself is a static PWA with no dependencies. Only the online copy's function uses a package. Run `python3 -m http.server 8000 --bind 127.0.0.1` from the project directory and open [localhost](http://127.0.0.1:8000).

```sh
npm install
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node --test logger.test.cjs log.test.mjs
```

Set `CHROMIUM_PATH` to use an existing Chromium executable. `netlify.toml` publishes the project root while blocking public downloads of the tests, `README.md`, the package files, the function source and `netlify.toml`.
