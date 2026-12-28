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
  assert.equal(await page.getByText('Totals match', { exact: true }).count(), 1)
  await page.clock.fastForward(24 * 60 * 60 * 1000)
  await page.getByText('₹200 short', { exact: true }).waitFor({ timeout: 2000 })
  assert.equal(await page.getByLabel('Select date').inputValue(), '2026-12-30')
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  const selectedDate = () => page.getByLabel('Select date').inputValue()
  const advance = async () => {
    await page.clock.fastForward(86400000)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => resolve())),
    )
  }
  await click('Sharma Kirana Demo shop')
  await click('Switch to My own shop')
  await advance()
  assert.equal(
    await selectedDate(),
    '2026-12-31',
    'personal current-day view must follow midnight',
  )
  for (const shop of ['personal', 'demo']) {
    if (shop === 'demo') {
      await click('My own shop Personal shop')
      await click('Switch to Sharma Kirana')
    }
    await click('Previous day')
    const past = await selectedDate()
    await advance()
    assert.equal(await selectedDate(), past, 'past selection must stay fixed')
    await click('Next day')
    await click('Next day')
    const started = await selectedDate()
    await click('Add entry')
    await page.locator('[name=title]').fill('Midnight sale')
    await page.locator('[name=amount]').fill('123')
    await advance()
    assert.equal(
      await selectedDate(),
      started,
      'draft retains its starting date',
    )
    await click('Save entry')
    const entries = (await snapshot())[shop].days[started].entries
    assert.ok(
      entries.some((e) => e.title === 'Midnight sale' && e.amount === 12300),
    )
    if (shop === 'demo')
      assert.ok(entries.some((e) => e.title === 'Milk & dairy'))
    // Closing the dialog schedules the current-day view after the entry is saved.
    const expected = shop === 'personal' ? '2027-01-02' : '2027-01-04'
    await page.waitForFunction(
      (date) =>
        document.querySelector('input[aria-label="Select date"]').value ===
        date,
      expected,
      { timeout: 2000 },
    )
    assert.equal(await selectedDate(), expected, 'follow today after saving')
  }
  console.log(
    'PASS · demo rollover on reload and across midnight, saved history and personal shop intact',
  )
} finally {
  await browser.close()
}
