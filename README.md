# Tillwise

**The till is ₹200 short. The day's total is correct. Which payment went into the wrong column?**

Tillwise is a closing book for small shops that take cash, UPI and credit. Compare the register against a counted drawer and a day of UPI receipts. See the effect of a correction before committing it. Everything runs locally in the browser.

**Tillwise 1.4.3 · Grouped rupee amounts** · [Evidence pack](output/pdf/Tillwise-Evidence.pdf) · [Run ledger](docs/run-ledger.md) · [Alert review](docs/evidence.md#alert-fix-and-review)

Rupee fields accept Indian and Western grouping. For example, `1,25,000.50` and `125,000.50` record the same amount. In receipt CSVs, use `125000.50` because commas separate columns.

Saving an unchanged count or repeating a receipt comparison with the same fields in a different order keeps a read alert acknowledged. Changing an amount, receipt issue or match count renews it.

**Published 1.4.3** · [Live demo](https://saurabhmj11.github.io/Tillwise/) · [Download 1.4.3](https://github.com/saurabhmj11/Tillwise/releases/download/v1.4.3/Tillwise-1.4.3.zip) · [1.4.3 release notes](https://github.com/saurabhmj11/Tillwise/releases/tag/v1.4.3)

The hosted site needs internet to open or reload. An already open page can keep working offline. For an offline start, extract the ZIP and open `index.html` in Chrome. To build from source, run the build below and open `dist/index.html`. The hosted site and local file have separate storage. Back up My shop before switching. Opening the ZIP from a phone file manager has not been verified.

[Local checks](#local-checks) · [Codex evidence pack](docs/evidence.md) · [Current PDF](output/pdf/Tillwise-Evidence.pdf)

## Shop counter

Use one device and one tab. For the examples, start with a fresh demo. If you used an earlier version, **Settings → Reset demo** replaces all demo records with the new sample catalogue. Your personal book stays separate. Reset the demo between the stock and receipt examples.

- Open **Stock** to add a product, its selling price, opening quantity and low-stock threshold. Pieces and packs use whole quantities. Kilograms and litres allow three decimals. Prices are in rupees per unit. Opening quantities do not count as purchases.
- Choose **Sell items** on an open day today. In a fresh demo, sell 1.25 kg of rice and two soaps. The basket rounds each line to paise and totals ₹171.88. Enter ₹200 cash to see ₹28.12 change. UPI requires manual confirmation in your payment app. Credit records no money received. Enter collections separately.
- Inspect **Entries** for the sale summary. Deleting an unlocked item entry reverses its stock effect. A purchase needed to cover later sales cannot be deleted if that would leave negative stock. Stock reflects the current book across all dates. Amount-only quick entries have no product information and do not affect stock.
- Use **Stock → Restock** for paid purchases. The cost is logged as an expense once. For damage, use **Edit → Correct stock count** with a reason. **Stock movements** shows the current entries and count adjustments.
- In My shop use **Settings → Backup and restore**. Download the unencrypted JSON and keep it private. Restore only a trusted backup. Confirming replaces the entire personal book, including reports, without merging. The demo remains separate. Back up before switching browsers, paths or devices.

- Enter a barcode on the product form. In Stock or Sell items, enter the digits to find it. On compatible browsers, **Scan** requests the camera for up to 30 seconds. Frames are processed locally without saving photos. Check the product and enter its quantity.
- **Customer khata** tracks labelled credit and collections across days. Use a different nickname per customer. Case and repeated spaces are ignored. Unlabelled transactions do not affect customer balances. Use **Collect from** for partial payments.
- Enter a product's optional unit cost before selling. **Reports → Monthly** estimates gross profit only for sale lines with a recorded cost. The estimate excludes overheads. Paid restocks are shown separately with optional supplier labels. Update the product cost manually when it changes.

Tillwise has no automatic bank or notification feed, multi-device synchronization, supplier credit or tax invoicing. Verify with synthetic data before a shop pilot.

## Quick entry on a phone

**Credit sale** requires a customer nickname. Use the same nickname for each sale to that customer. Description is for the item. A ₹300 credit sale followed by a ₹100 collection leaves ₹200 due in **Customer khata**. To intentionally record credit without a customer, use **Add entry → Credit sale** and leave the label blank. This affects credit totals only. Previous descriptions are never converted to customer names automatically.

Choose **Cash sale**, **UPI sale**, **Expense** or **Credit sale**. Tap a preset from ₹10 to ₹500 or enter a custom amount. Check the date and tap **Save entry**. Expenses can be paid in cash or by UPI. UPI sales are manual entries. Use **Check UPI** to compare receipts separately.

Use **Home**, **Entries**, **Reports** and **Alerts** at the bottom of the screen. The shop button at the top switches between the demo and your own book. **Add entry** still opens the full form for collections and custom times.

## Owner desk

Open **Owner desk** from Daily close. In the demo, mark the ₹200 shortage as read and reload. The shortage stays on the list until you correct it using the sample receipts below.

Three rule-based agents run locally while the app is open. One guides the selected day's close. Another tracks unfinished past days, cash and UPI differences and unverified receipt groups. The third groups alerts by shop and date. A changed day can alert you again. Closing with a note keeps unresolved issues visible.

Alerts stay in this browser. No messages go to another device. Only the operator can confirm changes or close a day.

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

Keep the offline HTML file at the same path in the same browser profile. Select the shop name and **Switch to My shop**. Set opening cash with the pencil, add transactions, then count the drawer and enter net UPI or compare a CSV.

- Expected balance equals opening cash plus paid sales and collections, less expenses. Credit sales stay separate until collected. UPI actual means receipts less UPI expenses for that date.
- Enter rupees with up to two decimal places. Use the calculator to count notes and coins. It stores the total only.
- Explain unresolved differences before closing. The app records a snapshot. Reopening requires a reason.

### What changed in 1.1.2

If Tillwise cannot read your saved book, choose **Download saved data** to keep a copy of the original text. Store the file privately. This recovery text cannot be restored as a shop backup. **Start fresh** asks for confirmation before permanently replacing both shops and their reports in this browser.

Amounts with paise now keep two decimal places, including when you reopen an entry. Whole rupees stay compact. At 375 px, the dashboard buttons now have touch targets of at least 24×24 px.

### What changed in 1.1.1

**Receipt review (finding 1).** A balanced manual count says **Totals match**. **All matched** requires a saved comparison with every receipt paired and both channels balanced. For example, set demo cash to ₹9,680 and save one ₹14,900 receipt at 06:01 in place of the five UPI payments. The old screen said **All matched**. The new one says **Totals match, receipts unverified (6 groups)**. Add a note to close. The report keeps the unresolved groups, including ambiguous matches. Changing entries or the UPI count clears the current comparison. Compare again to check the revised book.

**Working past midnight (finding 4).** The current-day view advances to the new local date in both shops. A date you selected in the past stays put. If an entry is open at midnight, check the date on the form. Saving posts to that date before the current-day view advances.

Two earlier fixes are included. A missing demo day gets fresh sample entries without changing the personal book or saved reports. Editing or deleting a corrected entry removes its old correction from subsequent closes. Earlier reports keep their original details.

### Optional UPI comparison

Use all completed payments for the selected local date. Tillwise cannot map payment app columns automatically. Convert the export locally to this exact UTF-8 CSV template first. Replace the date with your selected day. If you cannot convert it, enter the net UPI count manually. A matching total alone does not verify receipts.

```csv
date,time,amount,reference
2026-12-28,19:10,200.00,A1
2026-12-28,19:15,-50.00,A2
```

Use 24-hour HH:MM, negative expenses and unique references of 1–80 letters, digits, dots, underscores or hyphens. References are compared without regard to case. No quoted fields, grouping commas or additional columns. Limits are 512 KB and 5,000 rows.

The app checks the exact minute and signed amount. It offers one cash-to-UPI change only if every other UPI entry pairs uniquely and the change resolves both counts. Check the original receipt before confirming. A partial export, clock drift or split payment can mislead. Unmatched entries need manual review. [Decision and counterexamples](docs/receipt-review.md)

## Privacy and limitations

Use synthetic data for the hosted demo. For real records, prefer a dedicated local browser profile. No login, analytics, bank connection or cloud backup. Tillwise does not retain imported receipt files or their reference fields. Restoring a shop backup saves the book in this browser. Stock records may include product codes, supplier labels and customer nicknames. Browser storage holds the book, closing notes, corrections, matched counts and unresolved groups by minute, signed amount, reason and counts. Keep private identifiers out of free-text fields. Other users of that profile can see them. Different profiles, file paths and the hosted site have separate storage. Avoid concurrent edits. Clearing storage may lose the book. Downloaded reports are human-readable snapshots and cannot be imported.

## Upcoming updates

These are proposed priorities for future versions. They are not included in 1.4.3, and release dates are open.

1. **Check UPI payments on Android.** Start with PhonePe Business. With the owner's permission, use on-device notifications to suggest matches for recorded sales. Flag duplicates and uncertain matches for review. A notification alone cannot verify settlement. Keep manual entry and CSV checks available for other payment apps.
2. **Record returns at the counter.** Select items from the original sale, record a partial or full refund and return only resellable units to stock. Keep the original closed report intact.
3. **Plan restocks.** Turn low-stock warnings into a shopping list grouped by supplier. Let the owner adjust quantities before recording what actually arrived.
4. **Track supplier dues.** Record purchases on credit, partial payments and outstanding balances. Show the cash or UPI outflow on the day the shop pays.

Before prioritising these changes, test a full day of sales and closing with a shopkeeper on their own phone using fictional transactions. Record where they need help and which steps take the most time.

## Local checks

For a clean checkout, use Node 24 and Chrome. The check command builds the local app.

```sh
npm ci --no-audit --no-fund
npm run check
npm run smoke
npm run evidence
```

The checks cover 40 Node tests, TypeScript and a single-file production build. Offline Chrome exercises the closing flow at 1440 and 390 px, midnight in both shops and 18 browser regressions, including five at 360 px. The evidence command generates the PDF. After deployment, `npm run verify:live` checks the owner alert, reload, sample correction, closing checklist, quick cash sale, phone navigation, basket checkout, stock, khata and monthly reports. [Detailed results and limits](docs/evidence.md)

[AGENTS.md](AGENTS.md) · [Plan](docs/plan.md) · [Automated runs](https://github.com/saurabhmj11/Tillwise/actions) · [Releases](https://github.com/saurabhmj11/Tillwise/releases)
