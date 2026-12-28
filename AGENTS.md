# Working on Tillwise

- Keep the sales book on the device. No analytics, network calls or real customer data in fixtures.
- Store integer paise. Derive totals from entries. Count credit sales separately from money received. Compare each payment channel before combining totals.
- Closed days must stay locked until explicitly reopened with a reason. Preserve previous reports.
- Use local calendar dates. Test with an empty store as well as the demo.
- Use Node 24. Run npm ci, npm run check and npm run smoke before shipping. Test both narrow and wide screens when changing the interface.
- Record what actually happened in docs/evidence.md. Identify model and reasoning settings only if observed. Distinguish proposed work from runs and user feedback.
- Keep changes and commits focused. Never include local exports or browser profiles in Git.
- Parse only normalized, single-day payment files. Reject duplicates before comparison. Never persist references. Require explicit confirmation for any suggested correction.
- Preserve accessible names that include the amount on count buttons. Check the mobile preview, rejected CSV and report alongside the dashboard.
- For a release, regenerate the PDF with npm run evidence, check the rendered pages, and run npm run verify:live after Pages deploys. Use synthetic demo records only.
