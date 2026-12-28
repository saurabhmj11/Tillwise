import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'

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
    await page.screenshot({
      path: 'test-results/' + width + '.png',
      fullPage: true,
    })
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    )
    await click('Review difference')
    await page.getByText(/Milk & dairy at 19:10/).waitFor()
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
    await click('Cash count')
    await page.locator('[name=amount]').fill('9680')
    await click('Save')
    await page.getByText('All matched').waitFor()
    await nav('Sharma Kirana Demo shop')
    await click('Switch to My shop')
    await click('Add entry')
    await page.locator('[name=amount]').fill('500.25')
    await page.locator('[name=title]').fill('Test sale')
    await click('Save entry')
    await click('Count cash')
    await page.locator('.denoms input').first().fill('1')
    await click('Use total')
    await click('UPI total')
    await page.locator('[name=amount]').fill('0')
    await click('Save')
    await page.getByText('₹0.25 short', { exact: true }).waitFor()
    await nav('Transactions')
    await page.getByText('Test sale').click()
    await page.locator('[name=amount]').fill('500')
    await click('Save entry')
    await nav('Daily close')
    await click('Close day')
    await confirm('Close day')
    await nav('Close history')
    await page.locator('.report').click()
    await page.getByText('Closing report', { exact: true }).waitFor()
    assert.deepEqual(errors, [])
    console.log('PASS offline browser at ' + width + 'px')
    await page.close()
  }
} finally {
  await browser.close()
}
