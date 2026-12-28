import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
})
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const response = await page.goto('https://saurabhmj11.github.io/Tillwise/')
  assert.equal(response.status(), 200)
  const button = (name) => page.getByRole('button', { name, exact: true })
  await button('Check UPI').click()
  await button('Try sample receipts').click()
  const apply = button('Move to UPI and save ₹15,100')
  assert.ok(await apply.isDisabled())
  await page.getByRole('checkbox').check()
  await apply.click()
  await page.reload()
  await page.getByText('All matched').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'PASS · ' +
      page.url() +
      ' · HTTP 200 · sample payment confirmed and retained after reload',
  )
} finally {
  await browser.close()
}
