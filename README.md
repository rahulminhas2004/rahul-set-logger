# Rahul's Workout Set Logger

A mobile workout and meal log for the eight-week Upper/Lower A/B/C program. [Open the app](https://rahul-set-logger.netlify.app).

## Logging a session

1. The app opens on today's scheduled day (Mon–Sat, defaulting to Mon on Sunday). Pick a week or session anytime. Tap **Form & training notes** for cues and past notes. Enter whole reps or seconds (up to 10,000) and tick each completed set (`Enter` advances from reps → weight → tick).
2. Use kg per set (up to 1,000 kg), including decimals like `12.5` or `12,5 kg`, and per-side loads like `50/side`. Enter `BW` for bodyweight, or leave the weight blank on a bodyweight exercise. Use `+5` or `BW+5` for 5 kg added and `BW-5` for 5 kg of assistance. Avoid thousands commas like `1,000`.
3. **Summary** previews progress while the clock runs and warns if any filled-in sets were left unticked. **Finish** stops the clock. Active workout time and average rest automatically ignore gaps longer than 45 minutes. Tap **Save session to History** to save a snapshot; clearing and redoing a session on the same day saves as a new History entry without overwriting the earlier one.
4. **Meals** track per local calendar day, stay synced with any History session from the same date, and include a Prev/Next day switcher (plus a **Rest-day meals** list in History) so past days remain viewable and editable.
5. **History → Export backup** saves the device log as JSON. Keep a copy before clearing browser data, switching devices or restoring a file. A confirmed import replaces the device log.

Volume is entered kg × reps. The app counts only the extra load for weighted bodyweight movements. It excludes body mass, assistance and timed carries. It does not double per-hand or per-side loads. Existing history keeps its original totals until the session is updated.

## Development

This is a static site. Run `python3 -m http.server 8000 --bind 127.0.0.1` from the project directory and open [localhost](http://127.0.0.1:8000). The service worker needs localhost or HTTPS. After the first online load, reopen the same site for offline logging.

- `index.html` contains layout, styles and program data (with stable exercise IDs). `app.js` is the only copy of the app logic.
- `sw.js` uses a network-first strategy with offline cache fallback for the app shell and icons (`icon.svg` plus `icon-180.png`, `icon-192.png`, `icon-512.png` for iOS/PWA home screens).
- `netlify.toml` publishes the project root while blocking public downloads of `logger.test.cjs`, `README.md`, and `netlify.toml`. The app has no runtime dependencies or remote log storage.

## Regression tests

With Node.js 20+ and Playwright installed, run the following in a clean checkout.

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node --test logger.test.cjs
```

Set `CHROMIUM_PATH` to use an existing Chromium executable. Tests serve the app on a temporary loopback port. Each test uses an isolated browser context and synthetic entries, so no live workout data is needed.
