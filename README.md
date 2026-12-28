# Tillwise

**The till is ₹200 short. The day's total is correct. Which payment went into the wrong column?**

Tillwise is a closing book for small shops that take cash, UPI and credit. Compare the register against a counted drawer and a day of UPI receipts. See the effect of a correction before committing it. Everything runs locally in the browser.

[Try the live demo](https://saurabhmj11.github.io/Tillwise/) · [Download the offline app](https://github.com/saurabhmj11/Tillwise/releases/download/v1.1.0/Tillwise-1.1.0.zip) · [Codex evidence pack](docs/evidence.md) · [Four-page PDF](output/pdf/Tillwise-Evidence.pdf)

![The demo shop has ₹9,480 in cash against ₹9,680 expected](docs/desktop.png)

## Try the example

1. Choose **Check UPI → Try sample receipts**. The six payments total ₹15,100. The old manual UPI count was ₹14,900.
2. Inspect the extra ₹200 receipt at 19:10. It matches the cash sale for milk and dairy. Cash is ₹200 short and UPI is ₹200 over, so the combined ₹24,580 still looks right.
3. In this synthetic example the customer used UPI. Check the confirmation box and choose **Move to UPI and save ₹15,100**. Both channels now match without changing sales.
4. Choose **Close day → View report**. Download the report. Reopen with a reason to make a correction and keep the earlier report in **Close history**.

To replay, open **Settings → Reset demo**. On a phone, find Settings in the upper-left menu. Resetting the demo preserves the separate personal shop.

| Check the payment | Read the saved correction | Reject a duplicate |
| --- | --- | --- |
| ![Confirmation](docs/review.png) | ![Report](docs/report.png) | ![Duplicate reference](docs/rejected.png) |

## Use your own book

For offline use, extract the release ZIP and open `index.html` in Chrome. Keep the file at the same path. Select the shop name and **Switch to My shop**. Set opening cash with the pencil, add transactions, then count the drawer and enter net UPI or compare a CSV.

- Expected balance equals opening cash plus paid sales and collections, less expenses. Credit sales stay separate until collected. UPI actual means receipts less UPI expenses for that date.
- Enter rupees with up to two decimal places. Use the calculator to count notes and coins. It stores the total only.
- Explain unresolved differences before closing. The app records a snapshot. Reopening requires a reason.

### Optional UPI comparison

Use all completed payments for the selected local date. Convert the export to this exact UTF-8 CSV template first. Replace the date with your selected day.

```csv
date,time,amount,reference
2026-12-28,19:10,200.00,A1
2026-12-28,19:15,-50.00,A2
```

Use 24-hour HH:MM, negative expenses and unique references of 1–80 letters, digits, dots, underscores or hyphens. References are compared without regard to case. No quoted fields, grouping commas or additional columns. Limits are 512 KB and 5,000 rows.

The app checks the exact minute and signed amount. It offers one cash-to-UPI change only if every other UPI entry pairs uniquely and the change resolves both counts. Check the original receipt before confirming. A partial export, clock drift or split payment can mislead. Unmatched entries need manual review. [Decision and counterexamples](docs/receipt-review.md)

## Privacy and limitations

Use synthetic data for the hosted demo. For real records, prefer a dedicated local browser profile. No login, analytics, bank connection or cloud backup. Files and receipt references are discarded after comparison. Counts, transactions and confirmed changes stay in browser storage. Other users of that profile can see them. Different profiles, file paths and the hosted site have separate storage. Avoid concurrent edits. Clearing storage may lose the book. Downloaded reports are human-readable snapshots and cannot be imported.

## Reproduce the checks

Use Node 24, npm and Chrome. CI uses Playwright Chromium.

```sh
npm ci
npm run check
npm run smoke
npm run evidence
npm run verify:live
```

The first three commands install dependencies, run the unit suite, build a single-file app and test it offline. The last two regenerate the evidence PDF and test the deployed sample separately. Run `npm run dev` for development.

[AGENTS.md](AGENTS.md) · [Plan](docs/plan.md) · [Automated runs](https://github.com/saurabhmj11/Tillwise/actions) · [Releases](https://github.com/saurabhmj11/Tillwise/releases)
