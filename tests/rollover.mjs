import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { demoBook, freshBook, freshDay, closeDay } from '../src/ledger.ts'

const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
})
try {
  const page = await browser.newPage({
    offline: true,
    timezoneId: 'Asia/Kolkata',
  })
  const date = '2026-12-28'
  const tomorrow = '2026-12-29'
  const demo = closeDay(demoBook(date), date, 'Old shortage')
  const personal = freshBook('My own shop')
  personal.days[tomorrow] = { ...freshDay(), opening: 32100 }
  const file = new URL('../dist/index.html', import.meta.url).href
  await page.clock.install({ time: new Date('2026-12-29T12:00:00+05:30') })
  await page.goto(file)
  await page.evaluate(
    (state) => localStorage.setItem('tillwise-1', JSON.stringify(state)),
    { active: 'demo', demo, personal },
  )
  await page.reload()
  assert.equal(await page.getByLabel('Select date').inputValue(), tomorrow)
  assert.equal(
    await page.getByText('₹200 short', { exact: true }).count(),
    1,
    'missing sample on a new date after reload',
  )
  const snapshot = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('tillwise-1')))
  await page.getByRole('button', { name: /^Cash count/ }).click()
  await page.locator('[name=amount]').fill('9680')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.reload()
  const saved = await snapshot()
  assert.deepEqual(saved.personal, personal)
  assert.deepEqual(saved.demo.reports, demo.reports)
  assert.deepEqual(saved.demo.days[date], demo.days[date])
  assert.equal(saved.demo.days[tomorrow].cash, 968000)
  assert.ok(saved.demo.days[tomorrow].entries.length > 0)
  assert.equal(await page.getByText('All matched').count(), 1)
  await page.clock.fastForward(24 * 60 * 60 * 1000)
  await page.getByText('₹200 short', { exact: true }).waitFor({ timeout: 2000 })
  assert.equal(await page.getByLabel('Select date').inputValue(), '2026-12-30')
  console.log(
    'PASS · demo rollover on reload and across midnight, saved history and personal shop intact',
  )
} finally {
  await browser.close()
}
