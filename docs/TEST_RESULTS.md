# Test results for the current project revision

## Automated checks performed

Command:

```bash
node tests/run-tests.js /path/to/2026-08-12_13-22-23_serviceLog_enGB.txt
```

Result for the supplied Hamilton T1 sample log: **58 passed, 0 failed**.

The checks cover:
- Synthetic clock-correction and multi-session fixtures.
- Configurable 1–168 hour session-gap threshold.
- Preserving original event timestamps across clock corrections.
- Explicit pass/fail interpretation and negated/ambiguous wording.
- Informational service software On/Off events.
- Singular and plural Binary valve test names.
- Repeated failed-then-passed attempts and review warnings.
- Alarm Monitor aggregate events stored as group summaries, not duplicate checklist tests.
- Calibration history and latest-event/latest-successful-calibration separation.
- Duplicate detection and same-serial historical sessions.
- Excel workbook creation and read-back using the bundled ExcelJS library.
- Workbook worksheets, headers, result fills, filters, frozen rows, editable engineer cells, and original timestamps.
- Individual HTML report generation.
- JSON backup/restore validation, merge, replace, and engineer preservation.
- ZIP structure generation and read-back using the bundled JSZip library.

## Results from the supplied sample log

- Model: HAMILTON-T1
- Serial number: 21665
- Session date: 2026-08-12
- Detected sessions: 1
- Original 2000-01-08 event timestamps are retained.
- The 2000-to-2026 clock correction is recognized and used only for grouping; timestamps are not rewritten.
- 10 calibration events retained.
- 2 `Alarm Mon. tests` group-summary events retained separately.
- 1 other unlisted Test entry retained.
- Test counts: 35 Passed, 1 Failed, 0 Not Found, 0 Needs Review, 2 Informational.
- Overall result: Failed, because the latest recorded Autozero airway test result is Failed.

## Not verified in this environment

- Visual and interaction testing in a real Chrome or Edge browser.
- Opening the generated workbook in Microsoft Excel itself (the workbook was written and read back programmatically).
- Large-batch performance with hundreds of real log files.
- Clicking the ZIP download button in a real browser (the ZIP archive was generated and read back in Node using the bundled JSZip library).
- The optional jsdom UI smoke test. It is provided in `tests/ui-smoke.js` and requires `jsdom` and `fake-indexeddb` to be installed for the test environment only.

The automated parser and export checks do not replace operational review of session boundaries and ambiguous service-log entries.
