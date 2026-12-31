# Tillwise run ledger

| Date | Stage | Task | Model | Reasoning effort | Why this setting | Result | Checks run | Commit ID |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-31 | Test, Build | 1.4.3 grouped rupee inputs | gpt-6.3-astra | medium | Claude Code found the issue in a simulation, drafted the prompt and launched Codex CLI at medium for a money parser with a clear test. Setting recorded from the CLI header. | Valid Indian and Western grouping accepted. CSV rules unchanged. | New test failed first. Sandbox blocked npm ci, npm run check and npm run smoke. Approved retries succeeded with 40 unit tests, build, both offline widths, rollover and 18 browser regressions. | [f16f079](https://github.com/saurabhmj11/Tillwise/commit/f16f079f1f3f524b38b5e79cb453f3fa0047491d) |
| 2026-12-30 | Review, Test, Build | Audit evidence gaps and keep a read alert acknowledged when an unchanged count is saved | gpt-6.3-astra | medium | | Read state persisted after an unchanged save. Changed amounts, receipt issues and status still renewed alerts. | Before fix, both targeted tests failed. After fix, npm run check passed 37 tests and the build. npm run smoke passed 13 regressions, both offline widths and rollover. | [377f0f8](https://github.com/saurabhmj11/Tillwise/commit/377f0f8447be03675e2ea7c6c9813d2be598a3da) |
| 2026-12-30 | Review | Codex CLI review of the 1.4.1 alert fix | gpt-6.3-astra | medium | | One P2 at src/ledger.ts:207 in 377f0f8. Reordered fields renewed an alert. Fixed in the next ledger entry. | Static review of the exact git show diff and supporting source via codex review on stdin. Separate Node reproduction returned 0 unread with the original field order and 1 with reversed order. | `377f0f8` (review target) |
| 2026-12-30 | Test, Build | Fix P2 for reordered receipt fields in 1.4.1 | gpt-6.3-astra | medium | Effort was not changed for this task; the session ran at medium. | Reordered fields stay read. Changed counts and amounts renew alerts. | Targeted Node test failed first (1 !== 0) then passed. npm run check passed 38 tests and the build. npm run smoke passed 13 regressions, both widths and rollover. | [dc7b414](https://github.com/saurabhmj11/Tillwise/commit/dc7b41418856e36b254740248a1cbf41cb1a18f2) |

## Recovered release records

Dates use local time in India. Model and effort come from this Codex session’s turn metadata matched to tool results and Git commit times. Rows cover the observed work only. The participant can fill in the reasons for the settings.

| Date | Stage | Task | Model | Reasoning effort | Why this setting | Result | Checks run | Commit ID |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-29 | Build, Test, Ship | 1.3.0 quick entry and navigation | gpt-6.3-astra | medium | | Released the phone layout | 30 unit tests, 8 browser regressions and live verification | [eb6580b](https://github.com/saurabhmj11/Tillwise/commit/eb6580b49cd43cc0382ce283280610254f1938fe) |
| 2026-12-29 | Test, Document | 1.3.0 Pixel 7 closing test and evidence | gpt-6.3-astra | medium | | Saved the report after a retry | Physical Chrome check with a fictional shortage and reload | [45dfe5c](https://github.com/saurabhmj11/Tillwise/commit/45dfe5cd877767df6aa45307362b96def13fc094) |
| 2026-12-29 | Build, Test | 1.4.0 checkout, stock and backups | gpt-6.3-astra | medium | | Linked basket entries to inventory | 33 unit tests, 10 browser regressions and offline ZIP checks | [d162646](https://github.com/saurabhmj11/Tillwise/commit/d16264643b9917dc7962afceffd53175513a7b8f) |
| 2026-12-30 | Build, Review, Test | 1.4.0 scanner, khata and monthly reporting | gpt-6.3-astra | medium | | Fixed duplicate scanner cleanup and checked historical costs | 36 unit tests, 12 browser regressions and a separate monthly report test | [2f2284c](https://github.com/saurabhmj11/Tillwise/commit/2f2284c9187ec9bb7ec216580dfeb647881cd09c) |
| 2026-12-30 | Test, Document, Ship | 1.4.0 Pixel 7 trial and release | gpt-6.3-astra | medium | | Camera detected a code after USB reconnection. Published HTML matched the phone build. | 36 unit tests, 13 browser regressions, live verification and downloaded ZIP comparison | [db63320](https://github.com/saurabhmj11/Tillwise/commit/db6332053aaff264ef1e8dbc82f33f5d73ae21c2) |

## Review method

The default CLI model was unavailable. The next `codex review --commit` attempt could not start Git in the Windows runner. Neither attempt produced a code verdict. The completed `codex review` received the full patch for `377f0f8447be03675e2ea7c6c9813d2be598a3da` and relevant files from that commit through standard input. Its header reported `gpt-6.3-astra` and `medium`. The reviewer inspected source only. The reproduction was run separately.

## Release PDF comparison

2026-12-31 (India) · Review · `gpt-6.3-astra` · medium (observed session setting). Compared SHA-256 hashes and extracted text across all nine pages. The v1.4.1 release differed from main at `578c944` on pages 4, 5 and 9 and from the unpublished local PDF on pages 3, 4, 5 and 9. No release asset was changed during this comparison.

## 1.4.2 release checks

2026-12-31 (India) · Test, Build, Document · `gpt-6.3-astra` · medium (observed in Codex Desktop). Four new 360 px tests failed against 1.4.1 and passed after the first changes. A fifth failed on the full entry form’s khata wording. After correction, `npm run check` passed 38 tests and built the app. `npm run smoke` passed both offline widths, midnight rollover and 18 browser regressions. [Code and tests](https://github.com/saurabhmj11/Tillwise/commit/c759717c43b012fbc7e52a78d10d954ac81744c6).

## 1.4.3 release verification

2026-12-31 (India) · Test, Document, Ship · `gpt-6.3-astra` · medium (observed in Codex Desktop). Separate from the original CLI fix. Reinstalled locked dependencies, then ran `npm run check` and `npm run smoke`. All 40 unit tests, the build, both offline widths, midnight rollover and 18 browser regressions passed. A separate 360 px Chrome check rejected `12,50` and confirmed three grouped cash sales after reload.
