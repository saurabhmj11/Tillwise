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
  const desk = () => page.locator('.owner-notice').click()
  await desk()
  await page.getByText('Cash is ₹200 short', { exact: true }).waitFor()
  await button('Review amounts').waitFor()
  await button('Mark as read').click()
  await page.reload()
  await desk()
  await page.getByText('0 unread', { exact: true }).waitFor()
  await page.getByText('Cash is ₹200 short', { exact: true }).waitFor()
  await button('Open day').click()
  await button('Check UPI').click()
  await button('Try sample receipts').click()
  const apply = button('Move to UPI and save ₹15,100')
  assert.ok(await apply.isDisabled())
  await page.getByRole('checkbox').check()
  await apply.click()
  await page.reload()
  await page.getByText('All matched').waitFor()
  await desk()
  await page.getByText('No outstanding alerts').waitFor()
  await button('Close this day').waitFor()
  console.log('PASS · Owner desk retained the read shortage until correction and advanced the checklist')
  assert.deepEqual(errors, [])
  console.log(
    'PASS · ' +
      page.url() +
      ' · HTTP 200 · sample payment confirmed and retained after reload',
  )
} finally {
  await browser.close()
}
