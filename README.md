# Ventilator Log Checker (v2)
Static, browser-only tool for Hamilton C1/T1/C2/C3 service logs. No server, no uploads, no external requests.

## Deploy on GitHub Pages
1. Create a repo and push this folder's contents (index.html, css/, js/, libs/) to the root of `main`.
2. Settings → Pages → Source: *Deploy from a branch* → `main` / `/ (root)` → Save.
3. Open `https://<user>.github.io/<repo>/`. All paths are relative.

## Use
1. Paste log text, or choose any number of .txt/.log files. A progress bar shows batch progress; failed files are listed with a **Retry** button.
2. Each section starting with a `-----` / `Model:` header becomes its own session. Within a section, session boundaries are inferred using the configurable 1–168 hour gap threshold (default 12 hours); this is a heuristic, not a confirmed Hamilton marker. Same serial number never overwrites; byte-identical re-uploads are skipped and reported.
3. Type an optional **Calibration Engineer** per session (or edit the cell in the exported workbook). It never affects results.
4. **Export combined Excel** (4 sheets), per-session **Export report**, or **all reports (.zip)**. Filenames: `HAMILTON-T1-21665-DD-MM-YYYY-Passed` (or `Failed` / `NeedsReview`).
5. **Backup / restore**: Export JSON backup regularly (browser storage is not permanent). Restore validates the file, shows new vs duplicate counts, and offers Merge (nothing deleted) or Replace (confirmed).

## Documentation
- `docs/USER_GUIDE.md` – how to load logs, read results, export, back up and restore
- `docs/DEPLOY_GITHUB_PAGES.md` – deployment steps
- `docs/TEST_RESULTS.md` – tests performed and remaining unverified items
- `tests/` – `node tests/run-tests.js [real-log.txt]` (uses bundled ExcelJS and JSZip); optional UI smoke test: install `jsdom` and `fake-indexeddb`, then run `node tests/ui-smoke.js [real-log.txt]`.

## Evaluation rules (summary; full detail in the user guide)
Test lists are unchanged from the original app (`js/lists.js`); the only edit is that the Binary valve pattern now accepts `test` and `tests`. Results come from explicit indicators only: FAILED, PASSED, OK, successful. Anything else is Needs Review. Service software On/Off entries are Informational, not Passed. The `Alarm Mon. tests` aggregate is retained as a separate group summary and is not scored as an individual checklist test. Recovered fail-then-pass sequences require review. Attempts are ordered by log sequence (newest-first logs are reversed). Clock-correction lines define clock epochs; a corrected timeline is used only to group events into sessions, never to rewrite timestamps. Unlisted Test entries are preserved. No calibration validity periods or test criteria are invented.

## Interface

The interface uses a compact dashboard layout: upload first, concise session summaries, and expandable test history, review flags, advanced settings, and backup tools. All existing parsing, report, Excel, and backup functions remain available.
