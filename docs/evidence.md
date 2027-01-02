# Tillwise 1.5.0 · Codex Evidence Pack

## Web release · 2 January 2027

[Live demo](https://saurabhmj11.github.io/Tillwise/) · [Release](https://github.com/saurabhmj11/Tillwise/releases/tag/v1.5.0) · [Code and tests · d61a6f2](https://github.com/saurabhmj11/Tillwise/commit/d61a6f25a67035543605e5149ab376d50ba614db) · [Practice shift](counter-pilot.md)

The participant asked for a simpler shop counter with Hindi and English screens, stock files, payment checks and an assistant. The browser accepts typed commands, manual entries and two specific receipt CSV formats. It does not read phone notifications or check a bank account. The download contains one HTML file.

After `npm ci --no-audit --no-fund`, `npm run check` passed all 62 unit tests, TypeScript and the single-file build. Vite ignored two module directives from the icon library. `npm run smoke` passed offline at 390 and 1440 px, midnight rollover and 32 [browser regressions](../tests/closing-review.mjs). Eight automated accessibility scans found zero issues. The live-demo script also passed against the local HTML with a local file URL and response check. The release session’s exact model and effort were not recorded.

**Release HTML SHA-256** `e7fea6e3c1c11ed939df01abfc556155e5d37980702ef3699353abe6aab510d1`

## Physical counter checks · Pixel 7 · 2 January 2027

USB automation drove a pre-release Tillwise page in an installed Android WebView at 411 × 914 CSS pixels. Temporary storage held fictional demo and empty shop books. The Android document picker handled real files. This was an engineering test with synthetic records. No shopkeeper participated.

The tested page had SHA-256 `6f570f179eca5a600f90cb3a0e7ce8374eb7ab67f81d495b89b4a9064dbe0041`. The release uses neutral wording for two optional payment prompts and their translations. The final HTML was checked in Chrome. It was not reinstalled on the Pixel.

| Check | Observed on the Pixel |
| --- | --- |
| Split checkout and returns | A ₹90 basket required confirmation of ₹60 cash and ₹30 UPI. Returning one unit refunded ₹45 cash and restored one unit. A damaged return reduced ₹62 of credit to ₹31 without adding stock. An excessive return was blocked. A separate ₹250 amount-only sale stored ₹100 UPI and ₹150 cash. |
| Closing and staff | A ₹1 payout gap disappeared after correcting the test deposit. The UPI count stayed independent. ₹200 in and ₹50 out changed drawer cash by ₹150 and cleared the prior settlement. The staff screen hid owner navigation. Staff cash, owner recount and expected cash were all ₹9,865. A wrong password failed. The WebView requested a 300,000 ms idle timer. An accelerated test fired it after 1.7 seconds and the book locked. |
| Credit and stock | A ₹100 credit note left ₹200 due on ₹300. Another fixture showed ₹31 current, ₹30 overdue by 1–30 days and ₹50 overdue by more than 30 days. ₹180 supplier credit less ₹20 left ₹160. Alias lookup worked. Selling two ₹21 packs and repeating that basket left eight of twelve. Insufficient stock blocked a repeat. Incomplete coverage and a stale count suppressed ordering. A seeded three-day history with a fresh count suggested eight packs and flagged expiry. |
| Files and reports | A six-column CSV with ₹100 received and ₹5 refunded gave ₹95 and eight unmatched groups against deliberately different entries. The references were absent from the saved day. Recount and the unexplained close were exercised. The accountant CSV separated cash, UPI and credit changes and omitted the tested names. Opening stock preview left the book unchanged until accepted. A second import was rejected. The exported stock CSV showed eight tea packs and six salt packs, with two damaged units recorded separately. |
| Recovery and language | A wrong backup password left the empty target unchanged. Correct decryption required explicit replacement confirmation. The restored shop matched the exported book exactly on the same phone, including a ₹214 cash and ₹100 UPI report. Reopening kept that report locked. The checked English and Hindi screens fit the viewport. |

Notification access stayed off by request. Synthetic messages sent directly to the WebView exercised reminder retention and clearing without posting a sale, and a ₹45 UPI plus ₹45 cash basket and matching refund. No Android notification delivery, real merchant detection, live payment, second-device transfer, microphone or new OCR test was performed. USB disconnected mid-test and was reconnected. After testing, the original demo opened with no temporary keys or lock, the five temporary files were removed, and the original USB stay-awake setting was restored.

## Development and review before release

- Four new [counter tests](../tests/counter-ops.test.ts) failed before implementation. A ₹250 bill went entirely to cash, credit had no due date, adding and removing cash both raised the balance, and a product shortcut was unknown. They passed after the changes. The suite also covers refunds, credit notes, sales coverage, ageing, settlement differences, completed payment rows and accountant exports.

A separate 360 px offline Chrome check found no horizontal overflow on Home, split checkout or the English and Hindi settlement screens. The lock hides screens. It does not encrypt the working book. The browser suite also tests password-protected backup transfer between isolated profiles. A real second phone remains untested.

### Earlier Pixel 7 checks · 1 January 2027

The original file input returned to Home during automation. The participant also reported the sample was missing from the picker. After a picker change, the phone opened a two-row stock CSV. An earlier fictional payment example sold two of ten biscuit packs for ₹42. The monthly CSV showed eight left and salt unchanged at 5 kg. A second import was rejected. A ₹9,480 recount offered the previous count and the 19:10 sale as checks. The separate UPI count stayed at ₹14,900. These earlier tests do not establish live merchant payment detection.

### Closing review

The supplied design brief proposed a recount before showing possible causes. [Rule tests](../tests/gaps.test.ts) initially failed because the module did not exist. They now exercise signed amounts, exact digit errors, repeated amounts, a 30-minute boundary, both tender directions and history after reopening. [Browser tests](../tests/closing-review.mjs) verify masked expectations, a reason required before editing, unexplained cash and UPI gaps preserved after reload and a Hindi recount. An initial smoke run matched the same sale in both history and transactions. The test now checks the exact transaction label. Two new test cases needed a corrected UPI fixture and a card-specific button selection.

The [owner pilot](closing-pilot.md) is proposed. These synthetic cases do not establish how often a hint is right or whether people find it helpful.

### Hindi and English

The English and Hindi interface is local. [Three offline Chrome regressions](../tests/closing-review.mjs) cover switching languages, credit and collection, receipt comparison, report download, stock units and layout widths from 320 to 1440 px. A customer named “Cash” kept that name in Hindi. The tests compare stored data before and after switching languages.

The first smoke run reported contrast failures while dialogs faded in. Removing the opacity transition kept the text readable immediately. The repeat `npm run check` passed 40 unit tests, TypeScript and the build. `npm run smoke` passed both widths, midnight rollover and 21 regressions. Eight standard scans and six additional 360 px Hindi scans returned zero automated accessibility findings. These were simulated browser checks. No field trial or independent Hindi language review was performed.

## Published 1.4.3

**31 December 2026** · [Release 1.4.3](https://github.com/saurabhmj11/Tillwise/releases/tag/v1.4.3) · [Code and tests](https://github.com/saurabhmj11/Tillwise/commit/f16f079f1f3f524b38b5e79cb453f3fa0047491d) · [PDF, page 11](../output/pdf/Tillwise-Evidence.pdf#page=11) · [Run ledger](run-ledger.md)

**Original CLI run, as recorded in the ledger.** The new amount test failed on `1,250` before the fix. The shared parser now accepts Indian and Western grouping. Tests cover malformed commas and CSV rejection of grouped amounts. The sandbox blocked `npm ci`, `npm run check` and `npm run smoke` with `spawn EPERM`. Approved retries outside the sandbox succeeded on Node 24.21.0 with 40 unit tests, the build, offline checks at 1440 and 390 px, rollover and 18 browser regressions.

**Release checks.** After `npm ci --no-audit --no-fund`, `npm run check` passed 40 unit tests, TypeScript and the build. `npm run smoke` passed both offline widths, midnight rollover and 18 browser regressions. Eight automated accessibility scans reported zero findings.

**Cash entry at 360 px.** An additional Chrome check with synthetic records rejected `12,50`. After reload, `1,250` was stored as 125000 paise. Both `1,25,000.50` and `125,000.50` were stored as 12500050 paise. The CSV template still requires ungrouped amounts.

HTML SHA-256 `e5bd393a0bbb37a9f0cf68919d0f90079341b00b08550ecec54b388e7153b4a4`.

## Published 1.4.2

**31 December 2026** · [Release 1.4.2](https://github.com/saurabhmj11/Tillwise/releases/tag/v1.4.2) · [Code and tests](https://github.com/saurabhmj11/Tillwise/commit/c759717c43b012fbc7e52a78d10d954ac81744c6) · [PDF, page 10](../output/pdf/Tillwise-Evidence.pdf#page=10) · [Browser tests](../tests/closing-review.mjs) · [Run ledger](run-ledger.md) · [Credit form at 360 px](credit-360.png)

The participant supplied a simulated kirana day from an external review. It used fictional transactions. No shopkeeper participated. Codex tested selected cases in offline Chrome with Playwright. The original live script was not rerun.

**Test first.** Against the 1.4.1 build, `node --test --test-name-pattern=360px tests/closing-review.mjs` failed all four new tests. A description alone saved credit, eight home text items measured below 12 px, and the CSV and offline explanations were missing. All four passed after the first changes. A separate fifth test then failed because Add entry promised a khata posting even without a customer label.

**What changed.** Quick credit already had a customer field. It now rejects missing and whitespace-only nicknames. A fictional ₹300 sale with a separate Hindi description appeared in My shop under Sharma ji. Collecting ₹100 left ₹200 due after reload. Add entry still accepts unlinked credit and explains its effect. Previous descriptions remain untouched. Home text measured at least 12 px without sideways scrolling at 360 px.

**Limits.** The hosted site needs internet to load. The downloaded HTML can start offline in Chrome. The CSV template requires one date and four specific columns. The tests checked the guidance and offline build. No new phone file-manager trial, real payment export or field validation was performed.

**Local verification.** `npm run check` passed 38 unit tests, TypeScript and the production build. `npm run smoke` passed offline Chrome at 1440 and 390 px, midnight rollover and 18 browser regressions. Eight automated accessibility scans returned zero findings. Local HTML SHA-256 `b3e893611858fe893518b31be75b9e5c373b21d60c2c47289fdf894413aa73a2`.

## Published 1.4.1

[Live demo](https://saurabhmj11.github.io/Tillwise/) · [Release 1.4.1](https://github.com/saurabhmj11/Tillwise/releases/tag/v1.4.1) · [Archived 1.4.1 PDF](https://github.com/saurabhmj11/Tillwise/releases/download/v1.4.1/Tillwise-Evidence.pdf) · [Run ledger](run-ledger.md) · [Alert fix and review](#alert-fix-and-review)

For 1.4.1, `npm ci --no-audit --no-fund` installed the locked dependencies. `npm run check` passed 38 unit tests, TypeScript and the production build. `npm run smoke` passed 13 browser regressions, both offline widths and midnight rollover. Eight automated accessibility scans reported zero findings.

HTML SHA-256 `796bf5778038c22e56bd565f609f36aa87c7f31c610a5adb3098698729c6a54a`.

## Tillwise 1.4.0 · Stock, checkout and daily closing

[Live demo](https://saurabhmj11.github.io/Tillwise/) · [Release](https://github.com/saurabhmj11/Tillwise/releases/tag/v1.4.0) · [Archived 1.4.0 PDF](https://github.com/saurabhmj11/Tillwise/releases/download/v1.4.0/Tillwise-Evidence.pdf) · [Stock and backup](https://github.com/saurabhmj11/Tillwise/commit/d162646) · [Scanner, khata and trading reports](https://github.com/saurabhmj11/Tillwise/commit/2f2284c)

### Physical shop counter test

Codex drove Chrome 159 on a physical Pixel 7 running Android 17 over USB. The 411 × 782 CSS pixel viewport used an isolated demo shop. All transactions were fictional. The participant presented a retail barcode to the camera.

| Check | Observed result |
| --- | --- |
| Checkout | A typed barcode found rice. Selling 1.25 kg at ₹65.50/kg gave ₹81.88 after rounding. Tendering ₹100 showed ₹18.12 change. Stock fell from 8.5 to 7.25 kg and persisted after reload. |
| Restock | Saving the UPI purchase stayed disabled until confirmation. Buying 2 kg at ₹42 added ₹84 to supplier history and raised stock to 9.25 kg. Trying to sell 20 kg showed a warning. |
| Monthly report | The report kept the earlier ₹40/kg unit cost after an edit to ₹42. Estimated gross profit on the sale was ₹31.88. The calculation excluded sales without recorded costs. |
| Customer khata | A ₹100 credit sale rejected a ₹101 collection. A ₹25 UPI collection left ₹75 due after reload. |
| Camera retry | The camera opened, then USB disconnected. After reconnection the scanner detected a barcode and closed its preview. The test did not verify the exact decoded digits or match the physical product to the catalogue. |

Home, basket, checkout, stock, monthly report and khata fit without horizontal overflow. The temporary fictional book was removed. UPI confirmation was manual. No bank transfer, automatic payment capture or independent shopkeeper trial was verified. No camera frames, scanned digits or device identifiers are included.

The production HTML matched the extracted file used on the phone byte for byte. SHA-256 `28833358658118853b12b7c1b22b4d6f0f3a3ae77609dcbd70c49275f5cea26f`.

### Automated checks

`npm run check` passed 36 tests, TypeScript and the production build. `npm run smoke` passed the 1440 and 390 px flows, eight automated accessibility scans, midnight rollover and 13 browser regressions. The automated scanner test uses a simulated camera. Its first run timed out when cleanup stopped a stream twice. Clearing the stream reference fixed the duplicate stop. The retry covered detection, cancellation and permission denial. The physical camera run above was separate.

## Closing book 1.3.0 · Quick entry and phone navigation

[Live demo](https://saurabhmj11.github.io/Tillwise/) · [Download 1.3.0](https://github.com/saurabhmj11/Tillwise/releases/tag/v1.3.0) · [Seven-page evidence PDF](https://github.com/saurabhmj11/Tillwise/releases/download/v1.3.0/Tillwise-Evidence.pdf) · [Phone dashboard](mobile.png) · [Cash form](quick-cash.png)

### Physical phone test · 29 December 2026

Codex served the downloaded v1.3.0 HTML over USB to Chrome 159.0.8154.112 on a Pixel 7 running Android 17. The file matched the deployed HTML byte for byte. Automated touch events and form filling used fictional entries at an isolated local address.

[App commit eb6580b](https://github.com/saurabhmj11/Tillwise/commit/eb6580b) · [Main deployment](https://github.com/saurabhmj11/Tillwise/actions/runs/52502279062) · [Release checks](https://github.com/saurabhmj11/Tillwise/actions/runs/52502557913). These GitHub runs cover the build and browser tests. The device test ran separately over USB.

| Check | Observed on the Pixel 7 |
| --- | --- |
| Owner alert | Marking the ₹200 shortage as read cleared the unread count. The shortage remained visible after reload. |
| UPI review | The button to move ₹200 to UPI and save ₹15,100 stayed disabled until confirmation. After reload, the book showed All matched and the alert cleared. |
| Quick sale | A ₹100 cash sale survived reload. Entries showed ₹100 and Alerts showed a new ₹100 shortage. Home and Reports also opened. |
| Closing | An empty explanation left the close dialog open. With a note, the report survived reload and the Cash sale shortcut disappeared. |
| Layout | All seven checked views fit the viewport. No measured button with a nonzero area was smaller than 24 × 24 CSS pixels. |

At 411 × 782 CSS pixels, the document width was 411 on Home, receipt review, quick cash, Entries, Reports, Alerts and the saved report. The width and button measurements cover those screens only.

**Retry.** The first automated attempt to target Close day in the dialog timed out. The retry scrolled the button into view, tapped its centre and removed focus from the note field before the final tap. The flow passed. The cause of the timeout remains unconfirmed.

This was one automated device test. It did not measure independent shopkeeper usability, bank connectivity or automatic payment capture.

### Browser simulations and release checks

I ran the [live scenario](../tests/live.mjs) against the offline build in Chrome before deployment. After correcting the sample receipts, I saved a ₹100 cash sale, reloaded and checked the entry and the new ₹100 shortage. All four navigation buttons worked.

The new 375 px browser test first failed to find Cash sale. After adding four entry shortcuts, it exercised cancellation, saving the selected amounts, shop isolation, closing and navigating to reports. The first mobile accessibility scan flagged a shop selector whose accessible name omitted Demo. I corrected it and adjusted the narrow table after inspecting the 320 px layout.

`npm run check` passed 30 tests and built the app. `npm run smoke` passed the 1440 and 390 px offline flows, all eight automated accessibility scans, rollover and eight browser regressions. In additional offline Chrome checks, the dashboard and cash form fit the viewport widths of 320, 375, 390, 768, 1080 and 1280 px without horizontal page overflow. The 375 px cash form returned no automated axe findings. These were browser simulations. UPI shortcuts record manual entries only.

## Closing book 1.2.0 · Owner desk · 29 December 2026

[Live demo](https://saurabhmj11.github.io/Tillwise/) · [Download 1.2.0](https://github.com/saurabhmj11/Tillwise/releases/tag/v1.2.0) · [Five-page evidence PDF](https://github.com/saurabhmj11/Tillwise/releases/download/v1.2.0/Tillwise-Evidence.pdf) · [Implementation](https://github.com/saurabhmj11/Tillwise/commit/654c9ef) · [Passing deployment](https://github.com/saurabhmj11/Tillwise/actions/runs/52448924018)

The participant requested offline closing guidance, tracking and in-app owner alerts. The [three rule-based agents](../src/agents.ts) run in the open app. They guide the next step, track unresolved dates and group alerts by shop and day. The previous v1.1.2 ZIP predates these changes. No external messages or payment references are stored by the agents.

- The initial browser test failed to find Owner desk. The [unit tests](../tests/agents.test.ts) cover offsetting channel errors, unresolved receipts, overdue days, reopened reports and read status. The [375 px scenario](../tests/closing-review.mjs) checks reload, changed amounts, shop isolation and resolution.
- Before pushing, npm ci --no-audit --no-fund installed 28 packages. npm run check passed all 30 tests and the build. npm run smoke passed at 1440 and 390 px, simulated midnight and seven browser regressions. Eight automated axe scans reported no findings.
- Additional offline Owner desk checks at 320, 375 and 1440 px found no horizontal overflow or automated axe violations. A desktop check first expected one report, overlooking yesterday’s seeded report. A corrected check compared against the starting list and verified that reading an alert preserved both reports.
- After deployment, [npm run verify:live](../tests/live.mjs) returned HTTP 200. The read ₹200 shortage persisted on reload. Confirming the sample receipt cleared it and advanced the checklist. Hosted and local HTML shared SHA-256 `86BEFD346E5CB1B5480999562BF87985816AC39A52802253F61335A66A13227B`.
- Ran npm run evidence and inspected all five pages rendered by pdftoppm. PyMuPDF found only HTTPS links and no embedded files.
- The recorded Codex turn settings were `gpt-6.3-astra` with `xhigh` for implementation and `medium` for deployment and evidence. These settings describe Codex. Tillwise runs its rules without a model or network connection.

![Demo owner alert and closing checklist](owner.png)

## Closing book 1.1.2

[Live demo](https://saurabhmj11.github.io/Tillwise/) · [Download 1.1.2](https://github.com/saurabhmj11/Tillwise/releases/tag/v1.1.2) · [Archived four-page PDF](https://github.com/saurabhmj11/Tillwise/releases/download/v1.1.2/Tillwise-Evidence.pdf)

Codex reproduced three externally reported issues in offline Chrome with synthetic records on the unchanged 1.1.1 build at `2eba4ca`. The checks below cover the fixes developed on `fix/closing-book-recovery`.

**Model and effort.** Codex Desktop reported `gpt-6.3-astra` and `reasoningEffort: xhigh` for this thread when checked during reproduction and after verification. These observations apply to this Codex session. I have no model or effort record for the external test.

| Finding | Reproduction before the fix | Verified behavior after the fix |
| --- | --- | --- |
| Unreadable records | `{}`, `null` and missing days or reports caused a blank page. Malformed JSON left no recovery controls. A pending save could replace a changed value. | The [recovery tests](../tests/closing-review.mjs) checked 16 damaged values, including invalid nested records and an empty string. Downloads preserved the original text. Cancel left storage unchanged. Reset required a second confirmation. Another tab could trigger recovery and restore valid data. |
| Paise | Opening cash of ₹500.50 appeared as ₹500.5. Reopening the edit field also dropped the last zero. | [Formatting tests](../tests/ledger.test.ts) covered whole rupees, paise, negative values and Indian grouping. The browser displayed ₹1,23,456.10 and reopened the editable amount as `123456.10`. |
| Small controls | At 375 px, 11 dashboard buttons were too small. The opening-cash pencil measured 13×13 px and the day arrows measured 21×40 px. | All visible dashboard buttons measured at least 24×24 px. The named icons retained their widths. The page scroll width matched the 375 px viewport. |

### Commands and results

- For 1.1.2, I ran `npm ci --no-audit --no-fund`, `npm run check` and `npm run smoke` again. The single-file build was 384,970 bytes with SHA-256 `743461B4974C4CC5214743D41156E171FA456AB33D7B3FC38C1BBBFE1E6580C0`. I refreshed the screenshots from the synthetic demo, ran `npm run evidence` and inspected all four pages rendered by `pdftoppm`. PyMuPDF found 18 public HTTPS links and zero attachments.
- Before changing the implementation, `node --test --test-reporter=spec tests/ledger.test.ts tests/closing-review.mjs` produced 8 passes and 5 failures. The separate legacy correction control passed. Commit `9f5453d` records the regression tests. The additional edit-field test failed with `'500.5' !== '500.50'` before the input fix in `4b4cbad`.
- On Windows with Node 24.21.0, `npm run check` passed 25 tests with 0 failures and 0 skipped. TypeScript and the production build passed. Vite ignored two Lucide `use client` directives.
- `npm run smoke` passed in offline Chrome at 1440 and 390 px, with zero findings across eight automated axe scans. The simulated midnight test and all six new browser tests passed. I also ran `node --test tests/closing-review.mjs` with `CI=true` locally in Playwright Chromium. All six passed.
- In a separate offline Chrome check, I generated a synthetic correction and closed report using the ledger and receipt code from `fef3f49` (1.1.0). The revised app opened the report without rewriting the saved text. I also simulated a storage quota error during reset and confirmed the original value survived. I inspected the 375 px dashboard, recovery and confirmation screenshots.

## Published 1.1.1 evidence

**Closing book 1.1.1 · Solo project by [saurabhmj11](https://github.com/saurabhmj11) · Workshop 28 December 2026**

[Archived 1.1.1 PDF](https://github.com/saurabhmj11/Tillwise/releases/download/v1.1.1/Tillwise-Evidence.pdf) · [1.1.1 instructions](https://github.com/saurabhmj11/Tillwise/blob/v1.1.1/README.md) · [Download 1.1.1](https://github.com/saurabhmj11/Tillwise/releases/tag/v1.1.1)

## Midnight test failure and recovery

On `4815685`, GitHub Actions passed the two offline browser widths, then failed at `tests/rollover.mjs:94` on [attempt 1](https://github.com/saurabhmj11/Tillwise/actions/runs/52339005091/attempts/1) and [attempt 2](https://github.com/saurabhmj11/Tillwise/actions/runs/52339005091/attempts/2). Both reported `AssertionError [ERR_ASSERTION]: follow today after saving`. The date picker still read `2027-01-01` immediately after saving the personal-shop draft. Pages skipped deployment.

The entry had already passed the check that it was saved on its starting date. The test read the screen once while closing the dialog also triggered a date update. [Commit f480edf](https://github.com/saurabhmj11/Tillwise/commit/f480edfa1d0f282fed39a7faf5c7f659d1279787) changed only the test. It now waits up to two seconds for the exact next date, 2 January 2027 in the personal shop and 4 January in the demo. It still checks the original date and amount of each saved draft. The original failure did not reproduce locally, so the timing explanation remains an inference.

[GitHub Actions run 52340153288](https://github.com/saurabhmj11/Tillwise/actions/runs/52340153288) passed all 24 Node tests, both offline widths and the midnight test on `f480edf`. Pages deployed successfully. In a fresh Chrome session, `npm run verify:live` received HTTP 200, checked that the correction button was disabled until confirmation, applied the sample change to ₹15,100 UPI and found **All matched** after reload. The hosted HTML and the downloaded GitHub build matched the local SHA-256 below.

## Local verification of 1.1.1

The closing book was built in a separate checkout based on `fef3f49` (v1.1.0). The first regression tests and fixes are `62f05d8` and `8592905`. The review tests and fixes follow in `b23744a` and `2403dd9`. These results cover Windows, Node 24.21.0, npm 11.19.0 and offline Chrome.

| Command run | Observed result |
| --- | --- |
| `npm ci --no-audit --no-fund` | Installed 28 packages. npm warned about the esbuild postinstall script policy. |
| `npm run check` | 24 passed, 0 failed, 0 skipped. TypeScript, Vite and the notices step succeeded. Vite ignored two Lucide `use client` directives. |
| `npm run smoke` | Offline browser flows passed at 1440 and 390 pixels. The separate simulated-clock test passed in the Asia/Kolkata time zone. |
| `npm run evidence` | Generated the [1.1.1 PDF](https://github.com/saurabhmj11/Tillwise/releases/download/v1.1.1/Tillwise-Evidence.pdf) from the [1.1.1 print layout](https://github.com/saurabhmj11/Tillwise/blob/v1.1.1/docs/evidence-print.html). Rendered all four pages separately with `pdftoppm` for visual inspection. PyMuPDF found 18 public HTTPS links and zero embedded files. |

The resulting `dist/index.html` including notices was 381,038 bytes. Its local SHA-256 was `F09E0312E3A1BE858952C82736BE4E38F4D1E44D48A8ABE6E0DD13F8CCEAC489`. The checksum applies to the HTML file inside the ZIP.

At each width, axe scanned the dashboard, rejected CSV, comparison and report using the WCAG 2.0 and 2.1 A/AA tags. All eight scans returned zero findings. The two browser flows recorded zero HTTP(S) requests and zero page errors. These checks used browser viewports and synthetic data. They establish neither accessibility certification nor real-device coverage.

## Review findings and regression tests

The failing checks were run before the fixes in the development checkout. Commit IDs here refer to the corresponding changes in the closing-book history.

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

## Eight stages across 1.2.0–1.4.0

The commit links show the work that implements each decision. The [run ledger](run-ledger.md) records observed model settings. Physical tests used fictional transactions.

| Stage | Codex capability | Work and decision | Published evidence |
| --- | --- | --- | --- |
| Understand | Read the participant’s request and inspected the closing code. | The participant requested closing guidance, unresolved-day tracking and in-app owner alerts for 1.2.0. No shopkeeper has validated this need. | [654c9ef](https://github.com/saurabhmj11/Tillwise/commit/654c9ef5a203023212a01e596d54f42f447d74a7) · [e0728f6](https://github.com/saurabhmj11/Tillwise/commit/e0728f6fc35f95a9627a69735c7a97fa58047846) · [plan.md](plan.md) |
| Plan | Reviewed the plan and receipt acceptance cases. | Separate read status from unresolved issues. Count stock from current entries only, excluding saved reports. | [654c9ef](https://github.com/saurabhmj11/Tillwise/commit/654c9ef5a203023212a01e596d54f42f447d74a7) · [d162646](https://github.com/saurabhmj11/Tillwise/commit/d16264643b9917dc7962afceffd53175513a7b8f) · [receipt-review.md](receipt-review.md) |
| Build | Edited TypeScript and React files with patches. | Added phone shortcuts in 1.3.0 and stock, backups, barcode lookup, khata and monthly reports in 1.4.0. | [eb6580b](https://github.com/saurabhmj11/Tillwise/commit/eb6580b49cd43cc0382ce283280610254f1938fe) · [d162646](https://github.com/saurabhmj11/Tillwise/commit/d16264643b9917dc7962afceffd53175513a7b8f) · [2f2284c](https://github.com/saurabhmj11/Tillwise/commit/2f2284c9187ec9bb7ec216580dfeb647881cd09c) |
| Test | Ran Node tests and Playwright offline. | The three release runs covered 7, 8 and 13 browser regressions respectively. | [1.2.0](https://github.com/saurabhmj11/Tillwise/actions/runs/52450191742) · [1.3.0](https://github.com/saurabhmj11/Tillwise/actions/runs/52502557913) · [1.4.0](https://github.com/saurabhmj11/Tillwise/actions/runs/52674396951) |
| Review | Inspected test failures and drove Chrome over USB. | Investigated a closing timeout, duplicate camera cleanup and a physical scan interrupted by USB disconnection. | [45dfe5c](https://github.com/saurabhmj11/Tillwise/commit/45dfe5cd877767df6aa45307362b96def13fc094) · [2f2284c](https://github.com/saurabhmj11/Tillwise/commit/2f2284c9187ec9bb7ec216580dfeb647881cd09c) · [db63320](https://github.com/saurabhmj11/Tillwise/commit/db6332053aaff264ef1e8dbc82f33f5d73ae21c2) |
| Document | Edited Markdown and inspected rendered PDF pages. | Recorded the limits of owner alerts and distinguished barcode detection from manual UPI confirmation. | [e0728f6](https://github.com/saurabhmj11/Tillwise/commit/e0728f6fc35f95a9627a69735c7a97fa58047846) · [45dfe5c](https://github.com/saurabhmj11/Tillwise/commit/45dfe5cd877767df6aa45307362b96def13fc094) · [db63320](https://github.com/saurabhmj11/Tillwise/commit/db6332053aaff264ef1e8dbc82f33f5d73ae21c2) · [AGENTS.md](../AGENTS.md) |
| Ship | Published via GitHub CLI and compared file hashes. | Packaged 1.2.0, 1.3.0 and 1.4.0. The 1.4.0 download matched the live page and Pixel build byte for byte. | [aae9a38](https://github.com/saurabhmj11/Tillwise/commit/aae9a3870c83cf453aae375aca65a40ac18adbf6) · [eb6580b](https://github.com/saurabhmj11/Tillwise/commit/eb6580b49cd43cc0382ce283280610254f1938fe) · [db63320](https://github.com/saurabhmj11/Tillwise/commit/db6332053aaff264ef1e8dbc82f33f5d73ae21c2) |
| Automate | Reviewed workflow YAML and monitored Actions via GitHub CLI. | Main builds deployed after tests passed. Tag checks ran separately. | [1.2.0 main](https://github.com/saurabhmj11/Tillwise/actions/runs/52449879747) · [1.3.0 main](https://github.com/saurabhmj11/Tillwise/actions/runs/52502279062) · [1.4.0 main](https://github.com/saurabhmj11/Tillwise/actions/runs/52674163175) · [Workflow](../.github/workflows/verify.yml) |

### Alert fix and review

Commit [377f0f8](https://github.com/saurabhmj11/Tillwise/commit/377f0f8447be03675e2ea7c6c9813d2be598a3da) addressed the unchanged cash count. The unit test returned one unread alert instead of zero and the browser timed out waiting for zero after saving ₹9,480 unchanged. After the fix, saving that count kept the ₹200 shortage visible and read. Changing the count to ₹9,580 renewed the alert for ₹100. The existing midnight and reopen checks passed. No published run above includes this fix.

**P2 fixed in 1.4.1** · [dc7b414](https://github.com/saurabhmj11/Tillwise/commit/dc7b41418856e36b254740248a1cbf41cb1a18f2). Codex review found that the comparison in `377f0f8` depended on JSON field order. A separate Node check returned zero unread alerts for `{pairs: 0, issues: []}` and one for `{issues: [], pairs: 0}` on the same acknowledged day. The [new regression test](../tests/agents.test.ts) failed first with one unread alert instead of zero. The [fix](../src/ledger.ts) compares field values recursively and preserves array order. Reordering the receipt fields or nested issue fields now keeps the alert read. A different pair count or amount renews it. See the [review method](run-ledger.md#review-method).

Effort was not changed for this task; the session ran at medium.

## Model and reasoning-effort record

The Codex Desktop thread metadata was read twice during the earlier 1.1.0 work, before implementation and after the public demo check. This is a transcription of the two relevant fields. Personal and session identifiers are excluded.

```json
{"model":"gpt-6.3-astra","reasoningEffort":"high"}
```

The two observations agree. They describe the active thread at those points. No per-turn model or effort history was recorded for this patch. [Earlier evidence](https://github.com/saurabhmj11/Tillwise/blob/v1.1.0/docs/evidence.md)

The review required judgment about whether equal amounts could hide the wrong payment or a draft could move to another day. Scripts handled repeated checks. One [bounded test](../tests/receipts.test.ts) compared grouped matching against a second calculation that removes matches one at a time. They agreed across 1,024 generated small books. Larger books and other input patterns remain outside that comparison.

## Authorship and limits

Other assistance: Claude Code helped with planning, external review and testing, drafting some prompts, and publishing v1.1.1. For 1.4.3, Claude Code found the comma issue in a simulation, drafted the prompt and launched Codex CLI at medium effort. The application code was written with Codex.

The participant supplied the challenge brief, workshop date, publication decisions and feedback that the trial went smoothly. The workshop [ShopLedger invoice PR](https://github.com/JayanGupta/ShopLedger/pull/846) is separate. No workshop code, store records or repo history were copied into Tillwise.

No independent shopkeeper study, time saving or field accuracy is claimed. A future [field test](plan.md) should observe whether users recognize an ambiguous match. The current release assumes a normalized CSV, one active book on one device and one operator at a time.
