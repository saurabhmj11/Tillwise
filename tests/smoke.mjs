import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { sampleCSV } from '../src/receipts.ts'
import axe from 'axe-core'
const violations = []
async function audit(page, step) {
  await page.evaluate(axe.source)
  const findings = await page.evaluate(async () => {
    const result = await window.axe.run({
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
      },
    })
    return result.violations.flatMap((rule) =>
      rule.nodes.map((n) => [rule.id, n.target.join(' '), n.failureSummary]),
    )
  })
  if (findings.length) violations.push({ step, findings })
  console.log(
    step + ' · ' + findings.length + ' automated accessibility findings',
  )
}

const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
  headless: true,
})
try {
  await mkdir('test-results', { recursive: true })
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 960 },
      offline: true,
    })
    page.setDefaultTimeout(4000)
    const errors = []
    const network = []
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) network.push(req.url())
    })
    page.on('pageerror', (err) => errors.push(err.message))
    const button = (name) => page.getByRole('button', { name, exact: true })
    const click = (name) => button(name).click()
    const confirm = (name) =>
      page
        .getByRole('dialog')
        .getByRole('button', { name, exact: true })
        .click()
    async function nav(name) {
      if (width === 390) await click('Show menu')
      await click(name)
    }
    await page.goto(new URL('../dist/index.html', import.meta.url).href)
    await page.getByText('₹200 short', { exact: true }).waitFor()
    await page.evaluate(() => document.fonts.ready)
    await audit(page, 'Dashboard ' + width)
    await page.screenshot({
      path: 'test-results/' + width + '.png',
      fullPage: true,
    })
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    )
    await click('Review difference')
    const guide = page.getByRole('dialog')
    assert.equal(await guide.locator('.gap-card').count(), 0)
    await guide.getByLabel('Recount (₹)').fill('9480')
    await click('Use recount')
    await guide.getByText(/Sale · 19:10/).waitFor()
    assert.ok(!(await guide.innerText()).includes('Milk & dairy'))
    await click('Dismiss')
    await click('Close day')
    await confirm('Close day')
    assert.ok(await page.getByRole('dialog').isVisible())
    await page.locator('textarea').fill('Cash difference recorded')
    await confirm('Close day')
    await page.reload()
    await click('View report')
    const download = page.waitForEvent('download')
    await click('Download report')
    assert.match(
      await readFile(await (await download).path(), 'utf8'),
      /Cash difference recorded/,
    )
    await click('Dismiss')
    await click('Reopen day')
    await page.locator('textarea').fill('Recount')
    await confirm('Reopen day')
    await click('Cash count · ₹9,480')
    await page.locator('[name=amount]').fill('9680')
    await click('Save')
    // One receipt has the right net value but matches none of the five sales.
    await click('Check UPI')
    const dayKey = await page.getByLabel('Select date').inputValue()
    await page.locator('input[type=file]').setInputFiles({
      name: 'wrong-receipts.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        'date,time,amount,reference\n' + dayKey + ',06:01,14900,PRIVATE-REF',
      ),
    })
    await page.getByText('0 matched · 6 groups to review').waitFor()
    await click('Save UPI total ₹14,900')
    await page.reload()
    const warning = /Totals match, receipts unverified.*6/
    assert.match(await page.locator('.recon').innerText(), warning)
    await click('Close day')
    await confirm('Close day')
    assert.ok(await page.getByRole('dialog').isVisible())
    await page.locator('textarea').fill('Check individual receipts tomorrow')
    await confirm('Close day')
    await page.reload()
    await click('View report')
    const savedReport = page.getByRole('dialog')
    assert.match(await savedReport.innerText(), warning)
    await savedReport.getByText(/06:01.*Receipt only/).waitFor()
    const unresolved = page.waitForEvent('download')
    await click('Download report')
    const unresolvedText = await readFile(
      await (await unresolved).path(),
      'utf8',
    )
    assert.match(unresolvedText, /06:01.*Receipt only/)
    assert.match(unresolvedText, /19:42.*Ledger only/)
    assert.doesNotMatch(unresolvedText, /PRIVATE-REF/)
    assert.doesNotMatch(
      await page.evaluate(() => localStorage.getItem('tillwise-1')),
      /PRIVATE-REF/,
    )
    await click('Dismiss')
    await click('Reopen day')
    await page.locator('textarea').fill('Recheck UPI')
    await confirm('Reopen day')
    await click('UPI total · ₹14,900')
    await page.locator('[name=amount]').fill('14901')
    await click('Save')
    await click('UPI total · ₹14,901')
    await page.locator('[name=amount]').fill('14900')
    await click('Save')
    await page.getByText('Totals match', { exact: true }).waitFor()
    await nav('Close history')
    await page.locator('.report').first().click()
    assert.match(await savedReport.innerText(), warning)
    await click('Dismiss')
    await nav('Sharma Kirana Demo shop')
    await click('Switch to My shop')
    await click('Add entry')
    await page.locator('[name=amount]').fill('500.25')
    await page.locator('[name=title]').fill('Test sale')
    await click('Save entry')
    await click('Count cash')
    await page.locator('.denoms input').first().fill('1')
    await click('Use total')
    await click('UPI total · Enter amount')
    await page.locator('[name=amount]').fill('0')
    await click('Save')
    await page.getByText('₹0.25 short', { exact: true }).waitFor()
    await nav('Transactions')
    await page.getByText('Test sale').click()
    await page.locator('[name=amount]').fill('500')
    await page.locator('[name=reason]').fill('Checked ticket')
    await click('Save entry')
    await nav('Daily close')
    await click('Close day')
    await confirm('Close day')
    await nav('Close history')
    await page.locator('.report').click()
    await page.getByText('Closing report', { exact: true }).waitFor()
    await click('Dismiss')
    await nav('My shop Personal shop')
    await click('Switch to Sharma Kirana')
    await nav('Settings')
    await click('Reset demo')
    await confirm('Reset demo')
    await click('Check UPI')
    const dialog = page.getByRole('dialog')
    const date = await page.getByLabel('Select date').inputValue()
    const csv = sampleCSV(date)
    const file = (contents) =>
      page.locator('input[type=file]').setInputFiles({
        name: 'receipts.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(contents),
      })
    await file(csv + '\n' + csv.split('\n')[1])
    await page.getByText(/Duplicate reference/).waitFor()
    await audit(page, 'Rejected CSV ' + width)
    await dialog.screenshot({ path: 'test-results/rejected-' + width + '.png' })
    await file(csv)
    await page.getByText('Same total, different channels').waitFor()
    await click('Dismiss')
    await page.getByText('₹200 short', { exact: true }).waitFor()
    await click('Check UPI')
    await click('Try sample receipts')
    const apply = button('Move to UPI and save ₹15,100')
    assert.ok(await apply.isDisabled())
    await audit(page, 'Comparison ' + width)
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth))
    await dialog.screenshot({ path: 'test-results/review-' + width + '.png' })
    await page.getByRole('checkbox').check()
    await apply.click()
    await page.getByText('All matched').waitFor()
    await click('Close day')
    await confirm('Close day')
    await page.reload()
    await click('View report')
    await page.getByText(/Confirmed Cash → UPI/).waitFor()
    await audit(page, 'Report ' + width)
    await dialog.screenshot({ path: 'test-results/report-' + width + '.png' })
    assert.ok(
      !(await page.evaluate(() => localStorage.getItem('tillwise-1'))).includes(
        'SAMPLE-',
      ),
    )
    const changed = page.waitForEvent('download')
    await click('Download report')
    const receiptReport = await readFile(await (await changed).path(), 'utf8')
    assert.match(receiptReport, /Cash → UPI \| Milk & dairy/)
    assert.doesNotMatch(receiptReport, /SAMPLE-/)
    await click('Dismiss')
    await nav('Sharma Kirana Demo shop')
    await click('Switch to My shop')
    await page.getByText('Test sale', { exact: true }).waitFor()
    assert.deepEqual(network, [])
    assert.deepEqual(errors, [])
    console.log('PASS offline browser at ' + width + 'px')
    await page.close()
  }
  assert.deepEqual(violations, [])
} finally {
  await browser.close()
}
