# Tillwise · Codex Evidence Pack

## Regression checks after 1.1.0

The [first regression commit](../tests/rollover.mjs) was recorded as `62f05d8` before the fixes. Running `node tests/rollover.mjs` on the old build found zero instances of the expected ₹200 shortage on the next date. Running `node --test tests/corrections.test.ts` found one stale correction after both an edit and a deletion. The unrelated-edit control passed.

After the fixes I ran `npm run check` on Windows with Node 24. All 20 closing-book tests passed, followed by TypeScript and the production build. Vite ignored the two Lucide client directives. [Correction tests](../tests/corrections.test.ts) cover edits, deletion, identical replacements, older records without IDs, preservation of unrelated entries and previous report snapshots.

I then ran `npm run smoke`. Offline Chrome passed at 1440 and 390 pixels with zero findings on the eight automated accessibility scans. The additional browser test used a simulated Asia/Kolkata clock, reloaded a stored demo on 29 December, edited the new sample, reloaded again and advanced to 30 December. It checked that the saved personal book, older demo day and report list were unchanged. These are local checks of the revised build. The 1.1.0 release record below describes the earlier version.

**Solo project by [saurabhmj11](https://github.com/saurabhmj11) · Workshop 28 December 2026 · Version 1.1.0**

[Live demo](https://saurabhmj11.github.io/Tillwise/) · [Downloadable PDF](../output/pdf/Tillwise-Evidence.pdf) · [Release](https://github.com/saurabhmj11/Tillwise/releases/tag/v1.1.0) · [Verified CI and deployment](https://github.com/saurabhmj11/Tillwise/actions/runs/52331670055)

## A result you can reproduce

Choose **Check UPI → Try sample receipts**. The demo register expects ₹9,680 in cash and ₹14,900 in UPI. The drawer has ₹9,480. The day's six receipts total ₹15,100. Both sides add up to ₹24,580. The missing ₹200 is invisible to a combined-total test.

Five receipts pair uniquely. The sixth matches a ₹200 cash sale at 19:10. Confirm the simulated payment and close the day. Cash and UPI both match. The report preserves the correction. Sales stay unchanged.

[Preview](review.png) · [Report](report.png) · [Duplicate file refusal](rejected.png) · [Repeatable steps](../README.md)

## Eight stages

| Stage | Codex capability and decision | Inspect the work |
| --- | --- | --- |
| Understand | Read the workshop project's orders, sales summary and credit ledger. A collection raises the drawer without a new sale. A sale on credit does the reverse. | [Problem and exclusions](plan.md) · [Starting commit](https://github.com/saurabhmj11/Tillwise/commit/c3d70eb) |
| Plan | Wrote the zero-net example first and set rules for rejecting weak evidence before implementing receipt review. | [Decision record](receipt-review.md) · [Test-first change](https://github.com/saurabhmj11/Tillwise/commit/8facfda) |
| Build | Implemented integer paise, dated snapshots, local CSV validation and grouping by signed amount and minute. Separated the matching function from the confirmation UI. | [Ledger](../src/ledger.ts) · [Matcher](../src/receipts.ts) · [Preview](../src/ReceiptReview.tsx) |
| Test | Ran deterministic calculations in Node. Compared grouped matching with removing one exact match at a time. Used Playwright to test a real file input, a cancelled preview, locked days, reload, download and isolation of the demo. | [Unit cases](../tests/ledger.test.ts) · [Generated cases](../tests/receipts.test.ts) · [Browser tests](../tests/smoke.mjs) |
| Review | Inspected screenshots and historical report behavior. Added the missing shop name to snapshots. Fixed label and contrast defects found by axe. | [Snapshot fix](https://github.com/saurabhmj11/Tillwise/commit/cbf3d0a) · [Accessibility change](https://github.com/saurabhmj11/Tillwise/commit/ccd3030) |
| Document | Described the CSV contract, data boundaries and example. Generated a linked PDF from HTML with browser screenshots and checked all four rendered pages. | [Guide](../README.md) · [Contributor rules](../AGENTS.md) · [PDF generator](../scripts/evidence.mjs) |
| Ship | Built one offline HTML file including notices. Published to GitHub Pages and verified the hosted example in a clean browser. | [Live check](../tests/live.mjs) · [Releases](https://github.com/saurabhmj11/Tillwise/releases) |
| Automate | GitHub Actions tests pushes and PRs. The deployment job depends on successful tests and publishes only the app build on main. | [Workflow](../.github/workflows/verify.yml) · [Deployment change](https://github.com/saurabhmj11/Tillwise/commit/69c7cb2) |

## Model and reasoning-effort record

The Codex Desktop thread metadata was read twice during the 1.1 work, before implementation and after the public demo check. This is a transcription of the two relevant fields. Personal and session identifiers are excluded.

```json
{"model":"gpt-6.3-astra","reasoningEffort":"high"}
```

The two readings agreed. They describe the active thread. Version 1.0 did not capture exact per-turn effort. There is no claimed switch, token count, or reconstructed history. [Earlier pack](https://github.com/saurabhmj11/Tillwise/blob/v1.0.0/docs/evidence.md)

| Work in this thread | Why that approach fit | Decision checked by |
| --- | --- | --- |
| Understand and plan payment correction | High effort was retained for the risk of explaining a real shortage with the wrong receipt. Amount-only matching was too weak. | Signed expenses, duplicate times, credit and incomplete count counterexamples |
| Implement and review | High effort was retained for defining when a change is permitted and when a counted value must remain untouched. | A second calculation across 1,024 bounded inputs and browser confirmation checks |
| Test, package, document and deploy | Repeated checks were handed to scripts and CI. The model interpreted findings and reviewed the output. No additional model run is needed for these scripts. | Node assertions, axe results, static PDF page bounds, HTTP status and a browser reload |

## What changed after testing

- **Version 1.0** passed eight ledger tests. Its difference review could only look for an entry of the same amount. A renamed shop could relabel old reports before the snapshot fix.
- **Version 1.1** passed 15 tests, including one that evaluates 1,024 generated small books. This covers a bounded input space with two distinct amounts, repeated rows and two cash counts. It does not prove correctness for arbitrary books.
- **Browser review** found seven axe findings at each width across four views. Two controls omitted their displayed amounts from accessible names. Five text instances had insufficient contrast. After fixes, all eight scans reported zero violations under the selected WCAG 2.0 and 2.1 A/AA tags. These are automated checks, not a certification.
- **Privacy check** opened the built file in offline Chrome at 390 and 1440 pixels. The test observed zero HTTP(S) requests during the flows, checked the absence of sample references in saved state and downloaded text, and verified demo reset preserved the personal book.
- **Release check** ran on Windows with Node 24.21.0 and on GitHub Actions using Linux. The local HTML SHA-256 is `F72F4C2D8E0E16113D371EB766BA86437867FB57D625ED2F2F1AAF016161F3A5`. The separate Pages check returned HTTP 200 and kept the confirmed payment after reload.

## Authorship and limits

The participant supplied the challenge brief, workshop date, publication decisions and feedback that the trial went smoothly. Codex generated the implementation, tests, artwork and documentation under that direction. The workshop [ShopLedger invoice PR](https://github.com/JayanGupta/ShopLedger/pull/846) is separate. No workshop code, store records or repo history were copied into Tillwise.

No independent shopkeeper study, time saving or field accuracy is claimed. A future [field test](plan.md) should observe whether users recognize an ambiguous match. The current release assumes a normalized CSV, one device and a single operator.
