# Closing a kirana shop

## Understand
A register can show a correct sales total while the till is short. A sale on credit increases sales without adding cash. Collecting an older debt adds cash without a new sale. A cash expense changes the drawer again. The workshop ShopLedger app has orders, credit settlements and an invoice comparison. Its summary does not ask the operator to count cash and compare that count with receipts by channel.

This is a hypothesis from inspecting software. It still needs validation with shopkeepers. No starter code, records or shop identity carry into this project.

## Plan
One person on one device closes a day. They record the opening float, sales, credit collections and expenses, count notes and coins, then compare the drawer with cash movements and the UPI app with net UPI movements. A channel mismatch must survive cancellation by an equal and opposite mismatch. Require an explanation to close with a difference. Retain the report through later corrections.

Acceptance example in rupees

- Start with 500. Sell 200 cash, 300 UPI and 100 on credit. Collect 50 cash on an old account and spend 20 cash.
- Sales are 600. Expected cash is 730. UPI is 300.
- Counting 710 and 320 gives a zero net difference and two discrepancies.
- Closing locks the entries. Reopening requires a reason. A second close preserves both versions.

## Field test within the workshop month
1. Observe one close with consent. Ask which numbers the owner looks up and how they treat expenses. Record elapsed time without personal details.
2. Try the acceptance example on a phone. Check whether the owner can explain both differences before closing.
3. Compare three more evenings with the paper process. Document mistakes and improve the most confusing step.
4. Repeat the test, check the release offline, and attach anonymised findings and actual Codex settings before submission.

Exclude bank access, tax filing, customer balances and multi-device sync from this release.
