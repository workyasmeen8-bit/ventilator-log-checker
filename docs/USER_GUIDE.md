# User guide

## 1. Add logs
- **Choose TXT / LOG files**: select as many as you like; a progress bar shows the batch. Each file is listed afterwards as OK or failed with the reason. **Retry failed files** re-runs only those.
- Or paste raw log text into the box and press **Check pasted text**.
- A single service log normally holds a device's whole history. The app splits it into **inferred service sessions** using the configurable **Session gap threshold (hours)** (default 12; choose 1–168 hours). Events within that gap belong together on the clock-corrected grouping timeline. This is a heuristic, not a confirmed Hamilton session marker; review the inferred boundaries before relying on reports.
- A **device clock correction** line (`Date/time changed OLD => NEW`) is recognised. It does **not** start a new session: events logged before it (with the old clock) are grouped using the log order and the correction offset. All original timestamps stay exactly as logged. If a correction line cannot be read, the session is flagged for review instead of guessed.
- Loading the same log again (or a later export containing the same sessions) skips the identical sessions and tells you. Sessions with the same serial number but different content are always kept separately.
- The checkbox **Accept a failed O2 calibration entry** is the original app's setting. When ticked, a failed O2 calibration entry does not fail the session, but it is still flagged for review and shown in the history.

## 2. Reading the results
Each session card shows model, S/N, session date, export time, software version, overall result, the **latest calibration event** (with its result) and the **latest successful calibration** (they can differ, and a later failure is never hidden), warnings, and a table of every attempt with its exact date, time and original log line.

Statuses
- **Passed**: the entry contains an explicit PASSED, OK or successful indicator.
- **Informational**: a recorded service On/Off software state event. It is not treated as a passed test and does not contribute to the Passed count.
- **Failed**: the entry says FAILED.
- **Needs Review**: the wording is unclear or contradictory, or a result is otherwise unreliable.
- **Not Found**: no matching entry. This is not counted as a pass or a confirmed failure.

Overall result: any Failed → **Failed**; otherwise any Not Found, Needs Review, unlisted failed/unclear entry, or missing model/serial → **Needs Review**; otherwise **Passed**. Earlier failures followed by a later pass remain visible; the latest valid result is shown separately and the recovery makes the session Needs Review unless another current failure makes it Failed. A later unclear event remains Needs Review even if an earlier valid result exists.

Entries of type Test that are not on the model's checklist appear as **(Unlisted)** rows with their result and are listed in the warnings. The `Alarm Mon. tests` aggregate line is retained separately as a **group summary** because it summarizes alarm-monitor subtests; it is not scored as another individual checklist test. A failed or recovered group summary is flagged for review. The Detailed Test Results sheet includes a separate Latest Valid Result column. Informational `Temperature CPU` measurement lines are not tests; they are only counted in a warning.

## 3. Calibration Engineer
Type a name in the session card, or type it directly in the Calibration Engineer column of the exported workbook. It is optional, never guessed, and never changes any result. Each session has its own value.

## 4. Export
- **Export combined Excel**: four sheets (Session Summary, Detailed Test Results, Calibration History, Device History) with colours, filters, frozen headers and print layout. Session Summary and Device History also carry Latest Calibration Result and Latest Successful Calibration columns.
- **Export report** on a session card: a readable single-session report (HTML). Open it in Chrome/Edge; use **Print → Save as PDF** for a PDF. Name: `Model-SN-DD-MM-YYYY-Passed|Failed|NeedsReview`. The browser never overwrites an existing file (it adds "(1)").
- **Export all session reports (.zip)**: one report per session plus the combined workbook.

## 5. Backup and restore
Browser storage is not permanent. Press **Export JSON backup** regularly (the page shows when you last did).
**Restore from backup** checks the file first, shows how many sessions are new and how many are duplicates, then asks you to choose **Merge** (adds only new sessions; nothing is deleted or overwritten), **Replace** (replaces everything; asks again to confirm) or **Cancel**. **Delete all data** always asks for confirmation.

## 6. Limits
Very large batches use browser memory. If a batch of several hundred MB is selected you are warned first. Files are processed one at a time so the page stays responsive, and failures are listed rather than skipped.
