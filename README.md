# Tillwise

An offline closing book for a small shop. Check physical cash and net UPI receipts separately, track credit sales, and keep a report of each close.

[Download Tillwise 1.0.0](https://github.com/saurabhmj11/Tillwise/releases/download/v1.0.0/Tillwise-1.0.0.zip) · [Codex evidence pack](docs/evidence.md) · [Automated checks](https://github.com/saurabhmj11/Tillwise/actions/workflows/verify.yml)

![Tillwise desktop demo](docs/desktop.png)

## Try it in two minutes

Extract the release ZIP and open index.html in Chrome. The app works without a server. Keep the same file path and browser profile for subsequent visits.

1. The demo expects ₹9,680 cash and ₹14,900 UPI. The drawer has ₹9,480. Choose **Review difference** to find the ₹200 entry worth checking. A matching amount alone does not establish a cause.
2. Choose **Close day**, explain the shortage, and save. Choose **View report** to download a text copy.
3. Reopen with a reason and change the cash count to ₹9,680. Close again. **Close history** keeps both versions.
4. Choose the shop name in the sidebar, then **Switch to My shop** for an empty book. Enter the opening cash using the pencil. On a phone, use the menu at top left.

## Data and scope

The demo uses synthetic transactions. This is a manual, single-operator book with no bank connection. UPI actual means receipts less expenses for that date. Credit sales are excluded until payment is recorded as a collection. The cash calculator saves the total only.

Records live in browser local storage. Moving the file, changing browsers, private browsing or clearing the browser can make records unavailable. Anyone with access to that profile can see them. Keep downloaded reports separately. Reports are readable snapshots and cannot be imported. Avoid concurrent edits. No account sync or automatic backups are provided.

## Develop

Use Node 24 and npm. Run `npm ci` and `npm run dev` for local development. Run `npm run check` to run the unit tests, type-check and build dist/index.html with bundled third-party notices. Run `npm run smoke` with Chrome installed to exercise that artifact offline. CI uses Playwright Chromium.

[Project plan](docs/plan.md) · [Codex evidence pack](docs/evidence.md) · [Phone preview](docs/mobile.png) · [Contributor instructions](AGENTS.md)
