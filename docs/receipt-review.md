# When the total is right and the payment method is wrong

## Problem

The original demo has ₹9,480 in the drawer against ₹9,680 expected. The manual UPI count and register both say ₹14,900. Version 1.0 suggests checking entries for ₹200. It cannot distinguish a lost note from a sale recorded as cash when the customer actually scanned the QR code.

Try the six synthetic UPI rows in the next release. They total ₹15,100. Adding that to the counted cash gives ₹24,580, exactly the expected total. A total-only check would miss two errors. The extra receipt is at 19:10, when the register shows a ₹200 cash sale for milk and dairy.

## Decision before implementation

Compare a small, fixed-format, single-day CSV locally. Do not connect a bank or upload receipts. Use the exact local minute and signed amount in paise. Investigate every absent, extra or ambiguous payment. Only propose moving a cash entry to UPI if one receipt and one cash entry share a key, all other UPI rows match one-to-one, and moving it would reconcile both channels. Require confirmation after preview. Leave credit sales out. Preserve an explanation with the report without saving receipt references.

The rule deliberately misses clock drift, split payments and payments entered as UPI but received in cash. Absence of a receipt is weak evidence for changing a recorded UPI payment. A provider export must be converted to the documented template. Partial files can mislead, even with an exact match.

## Acceptance cases

| Case | Expected behavior |
| --- | --- |
| Six sample receipts, counted ₹9,480 | Five exact pairs, one proposed change. Preview keeps the book untouched. |
| Same minute and amount twice | Flag ambiguity. Never reuse one receipt for two entries. |
| Extra receipt, missing UPI row, count missing or cash still short | No suggested change. |
| Outflow | Compare negative amounts with expenses only. |
| Bad date, repeated reference or invalid amount | Reject the entire batch. |
| Locked day | Refuse edits. Original reports survive a later correction. |

## Evidence to collect

Run the same fixtures in Node and the offline browser. Capture preview, confirmation, report, and the rejected-file state. Verify zero network requests from the offline file and no persisted receipt references. Compare the decision against an independent remove-and-recount check on generated small books.
