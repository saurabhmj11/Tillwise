# Tillwise · Codex Evidence Pack

**Closing book 1.1.1 · Local release candidate · Solo project by [saurabhmj11](https://github.com/saurabhmj11) · Workshop 28 December 2026**

[Four-page PDF](../output/pdf/Tillwise-Evidence.pdf) · [Run the example](../README.md) · [Published 1.1.0](https://github.com/saurabhmj11/Tillwise/releases/tag/v1.1.0) · [Earlier CI and deployment](https://github.com/saurabhmj11/Tillwise/actions/runs/52331670055)

## Local verification of 1.1.1

The candidate was built in a separate checkout based on `fef3f49` (v1.1.0). The first regression tests and fixes are `62f05d8` and `8592905`. The review tests and fixes follow in `b23744a` and `2403dd9`. These results cover Windows, Node 24.21.0, npm 11.19.0 and offline Chrome. No 1.1.1 CI, deployment or hosted verification was run during this check.

| Command run | Observed result |
| --- | --- |
| `npm ci --no-audit --no-fund` | Installed 28 packages. npm warned about the esbuild postinstall script policy. |
| `npm run check` | 24 passed, 0 failed, 0 skipped. TypeScript, Vite and the notices step succeeded. Vite ignored two Lucide `use client` directives. |
| `npm run smoke` | Offline browser flows passed at 1440 and 390 pixels. The separate simulated-clock test passed in the Asia/Kolkata time zone. |
| `npm run evidence` | Generated the [PDF](../output/pdf/Tillwise-Evidence.pdf) from the [print layout](evidence-print.html). Rendered all four pages separately with `pdftoppm` for visual inspection. PyMuPDF found 16 public HTTPS links and zero embedded files. |

The resulting `dist/index.html` including notices was 381,038 bytes. Its local SHA-256 was `F09E0312E3A1BE858952C82736BE4E38F4D1E44D48A8ABE6E0DD13F8CCEAC489`. This identifies the tested file only.

At each width, axe scanned the dashboard, rejected CSV, comparison and report using the WCAG 2.0 and 2.1 A/AA tags. All eight scans returned zero findings. The two browser flows recorded zero HTTP(S) requests and zero page errors. These checks used browser viewports and synthetic data. They establish neither accessibility certification nor real-device coverage.

## Review findings and regression tests

The failing checks were run before the fixes in the development checkout. Commit IDs here refer to the corresponding changes in the isolated candidate history.

### Finding 1 · A balanced total hid six unresolved groups

Set demo cash to ₹9,680. Replace the five expected UPI payments with a single CSV receipt for ₹14,900 at 06:01 on the selected date. The preview found zero pairs and six groups. Saving the total showed **All matched** and allowed an unexplained close. The [browser regression](../tests/smoke.mjs) in `b23744a` failed on the old status.

After `2403dd9`, the warning **Totals match, receipts unverified (6 groups)** survived reload. The browser test tried an empty note, confirmed that the dialog stayed open, then supplied a note. It checked the saved report and the downloaded discrepancies, and found no test reference in the download or browser storage. Changing the UPI count and restoring it cleared the current comparison while the earlier report retained its warning. [Node cases](../tests/receipt-status.test.ts) also cover ambiguity, whitespace-only notes, changed entries and a replacement comparison at the same total.

### Finding 4 · An open personal book stayed on yesterday

The review left the current-day view open across simulated midnight. A ₹150 sale landed on the preceding date. The [rollover regression](../tests/rollover.mjs) in `b23744a` failed when the personal view kept the old date.

With `2403dd9`, the current-day view advanced in both shops. The test also selected an earlier date and checked that it stayed selected. In each shop it started a ₹123 entry, advanced the clock, saved it on the starting date and verified that the view then caught up.

### Earlier regressions · Missing demo days and stale corrections

- In `62f05d8`, `node tests/rollover.mjs` found no ₹200 shortage after loading a new date. With `8592905`, a missing demo day gets sample data. The test checked the personal book, previous demo day and report list, then verified that an edited count survived reload.
- Before the fix, `node --test tests/corrections.test.ts` found a stale correction after both edit and deletion. The unrelated-edit control passed. With `8592905`, [correction tests](../tests/corrections.test.ts) check the corrected entry's identity, lookalike replacements, older records without IDs and preservation of earlier report details.

## A result you can reproduce

Choose **Check UPI → Try sample receipts**. The demo register expects ₹9,680 in cash and ₹14,900 in UPI. The drawer has ₹9,480. The day's six receipts total ₹15,100. Both sides add up to ₹24,580. The missing ₹200 is invisible to a combined-total test.

Five receipts pair uniquely. The sixth matches a ₹200 cash sale at 19:10. Confirm the simulated payment and close the day. Cash and UPI both match. The report preserves the correction. Sales stay unchanged.

[Preview](review.png) · [Report](report.png) · [Duplicate file refusal](rejected.png) · [Repeatable steps](../README.md)

## Eight stages across the project

| Stage | Codex capability and decision | Inspect the work |
| --- | --- | --- |
| Understand | Read the workshop project's orders, sales summary and credit ledger. A collection raises the drawer without a new sale. A sale on credit does the reverse. | [Problem and exclusions](plan.md) · [Starting commit](https://github.com/saurabhmj11/Tillwise/commit/c3d70eb) |
| Plan | Wrote the zero-net example first and set rules for rejecting weak evidence before implementing receipt review. | [Decision record](receipt-review.md) · [Test-first change](https://github.com/saurabhmj11/Tillwise/commit/8facfda) |
| Build | Implemented integer paise, dated snapshots, local CSV validation and grouping by signed amount and minute. Separated the matching function from the confirmation UI. | [Ledger](../src/ledger.ts) · [Matcher](../src/receipts.ts) · [Preview](../src/ReceiptReview.tsx) |
| Test | Ran deterministic calculations in Node. Compared grouped matching with removing one exact match at a time. Used Playwright to test a real file input, a cancelled preview, locked days, reload, download and isolation of the demo. | [Unit cases](../tests/ledger.test.ts) · [Generated cases](../tests/receipts.test.ts) · [Browser tests](../tests/smoke.mjs) |
| Review | Reproduced the false receipt confirmation and wrong-day sale. Checked the resulting report, cleared comparisons and draft dates. | [Receipt tests](../tests/receipt-status.test.ts) · [Midnight checks](../tests/rollover.mjs) |
| Document | Described the CSV contract, data boundaries and example. Generated a linked PDF from HTML with browser screenshots and checked all four rendered pages. | [Guide](../README.md) · [Contributor rules](../AGENTS.md) · [PDF generator](../scripts/evidence.mjs) |
| Ship | Published 1.1.0 to GitHub Pages and checked that hosted example. Built and tested 1.1.1 as a single local HTML file. | [Earlier deployment](https://github.com/saurabhmj11/Tillwise/actions/runs/52331670055) · [Notices](../scripts/notices.mjs) |
| Automate | GitHub Actions tests pushes and PRs. The deployment job depends on successful tests and publishes only the app build on main. | [Workflow](../.github/workflows/verify.yml) · [Deployment change](https://github.com/saurabhmj11/Tillwise/commit/69c7cb2) |

## Model and reasoning-effort record

The Codex Desktop thread metadata was read twice during the earlier 1.1.0 work, before implementation and after the public demo check. This is a transcription of the two relevant fields. Personal and session identifiers are excluded.

```json
{"model":"gpt-6.3-astra","reasoningEffort":"high"}
```

The two observations agree. They describe the active thread at those points. No per-turn model or effort history was recorded for this patch. [Earlier evidence](https://github.com/saurabhmj11/Tillwise/blob/v1.1.0/docs/evidence.md)

The review required judgment about whether equal amounts could hide the wrong payment or a draft could move to another day. Scripts handled repeated checks. One [bounded test](../tests/receipts.test.ts) compared grouped matching against a second calculation that removes matches one at a time. They agreed across 1,024 generated small books. Larger books and other input patterns remain outside that comparison.

## Authorship and limits

The participant supplied the challenge brief, workshop date, publication decisions and feedback that the trial went smoothly. Codex generated the implementation, tests, artwork and documentation under that direction. The workshop [ShopLedger invoice PR](https://github.com/JayanGupta/ShopLedger/pull/846) is separate. No workshop code, store records or repo history were copied into Tillwise.

No independent shopkeeper study, time saving or field accuracy is claimed. A future [field test](plan.md) should observe whether users recognize an ambiguous match. The current release assumes a normalized CSV, one device and a single operator.
