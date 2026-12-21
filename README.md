# Rahul's Workout Set Logger

A mobile workout and meal log for the eight-week Upper/Lower A/B/C program. [Open the app](https://rahul-set-logger.netlify.app).

## Logging a session

1. Pick the week and session. Tap **Form & training notes** for cues and past suggestions. Enter whole reps or seconds and tick each completed set.
2. Use kg as entered per set, including decimals like `12.5` or `12,5 kg`. Enter `BW` for bodyweight, or leave the weight blank on a bodyweight exercise. Use `+5` or `BW+5` for 5 kg added and `BW-5` for 5 kg of assistance.
3. **Summary** previews progress while the clock runs. **Finish** stops it. Tap **Save session to History** to save a snapshot. Editing and saving the same week, session and date updates that snapshot. The workout date comes from the first completed set. Meals follow the local calendar day.
4. **History → Export backup** saves the device log as JSON. Keep a copy before clearing browser data, switching devices or restoring a file. A confirmed import replaces the device log.

Volume is entered kg × reps. The app counts only the extra load for weighted bodyweight movements. It excludes body mass, assistance and timed carries. It does not double per-hand or per-side loads. Existing history keeps its original totals until the session is updated.

## Development

This is a static site. Run `python3 -m http.server 8000 --bind 127.0.0.1` from the project directory and open [localhost](http://127.0.0.1:8000). The service worker needs localhost or HTTPS. After the first online load, reopen the same site for offline logging.

- `index.html` contains layout, styles and program data. `app.js` is the only copy of the app logic.
- `sw.js` caches the page, script, manifest and icon together. Bump its cache version when updating any of these files. Unregister the worker during development to avoid seeing an older build.
- `netlify.toml` publishes the project root. The app has no runtime dependencies or remote log storage.

## Regression tests

With Node.js 20+ and Playwright installed, run the following in a clean checkout.

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node --test logger.test.cjs
```

Set `CHROMIUM_PATH` to use an existing Chromium executable. Tests serve the app on a temporary loopback port. Each test uses an isolated browser context and synthetic entries, so no live workout data is needed.
