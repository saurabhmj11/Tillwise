# Tillwise · Codex evidence pack

[Public repository](https://github.com/saurabhmj11/Tillwise) · [Runnable release 1.0.0](https://github.com/saurabhmj11/Tillwise/releases/tag/v1.0.0) · 28 December 2026

## What was built

A shopkeeper can reconcile the physical drawer with daily cash movements and compare UPI separately. The demo shows ₹200 missing from cash. The difference review identifies same-amount entries to investigate and leaves corrections to the operator.

The challenge brief asked for a solo project covering eight stages. Inspecting the ShopLedger workshop app suggested this problem. Tillwise has separate source, fixtures and Git history. The [ShopLedger invoice PR](https://github.com/JayanGupta/ShopLedger/pull/846) is separate workshop work and is excluded from these project results.

## Lifecycle record

| Stage | Codex work and decision | Checkable evidence |
| --- | --- | --- |
| Understand | Read the existing sales summary, credit ledger and order fields. Identified why sales alone cannot predict cash. No interviews claimed. | [Problem statement](plan.md), c3d70eb |
| Plan | Defined the two-channel acceptance case, scope, field test and repository instructions. | [Plan](plan.md), [AGENTS.md](../AGENTS.md), c3d70eb |
| Build | Implemented integer paise, channel calculations and immutable day updates. Built a local React interface with bundled fonts and an original SVG storefront. | [Ledger](../src/ledger.ts), [UI](../src/main.tsx), 7defa93 and 6087122 |
| Test | Ran Node tests and offline Chrome flows at two widths. Fixed an ambiguous test locator matching both the report and history headings. | [Unit tests](../tests/ledger.test.ts), [Browser checks](../tests/smoke.mjs) |
| Review | Inspected both layouts and found that shop renames could relabel earlier reports. Captured the shop name at close and added a regression case. | cbf3d0a, [desktop](desktop.png), [mobile](mobile.png) |
| Document | Wrote a repeatable demo, accounting definitions, local data limitations and a validation plan. | [README](../README.md) and this pack |
| Ship | Produced one offline HTML file with styles, scripts, fonts, illustration and licenses. Verified a reload and report download without networking. | Release index.html built from cbf3d0a |
| Automate | Added an Actions workflow for pushes, PRs and manual runs. It checks the app before uploading the HTML and screenshots. | [Workflow](../.github/workflows/verify.yml), 4d659be. [GitHub Actions passed on e7bbbe3](https://github.com/saurabhmj11/Tillwise/actions/runs/52328398355). |

## Model and effort

One Codex session based on GPT-6 was used across all eight stages. The exact model selector and reasoning-effort setting were unavailable to the assistant. There were no observed model switches. No per-stage effort, token usage or time savings are inferred.

The most important judgment calls were separating credit from receipts, handling offsetting discrepancies and preserving prior reports. Repeatable arithmetic, type checks and browser interactions were verified with code. For later iterations, record the actual model and effort shown in the UI, task, rationale and result for each run. Retain a redacted screenshot or session export where available.

## Verification

- Windows, Node 24.21.0. The final `npm run check` passed eight tests, the TypeScript check and Vite build. Vite ignored two Lucide client directives in the browser bundle.
- `npm run smoke` passed at 1440 × 960 and 390 × 844. Checked a same-amount hint, missing explanation, close, reload, download, reopen, recount, shop switch, creation, denomination counter, edit and history. These were viewport tests in Chrome on desktop.
- Release SHA-256 is `917E3B6F120F3CFA9F708ADC2F9417352AB7EB3AB48E1C053AEB8F96FEB742D4` for the supplied 367,218-byte HTML file.

## Before submitting

Confirm the workshop date and exact stage labels against the organizer's instructions. Run the field test and attach actual model and effort evidence. No independent shopkeeper feedback is claimed.
