import { fileURLToPath } from 'node:url'
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { dateKey, demoBook, freshBook } from '../src/ledger.ts'

let browser
before(async () => {
  browser = await chromium.launch({
    channel: process.env.CI ? undefined : 'chrome',
  })
})
after(async () => browser?.close())

const url = new URL('../dist/index.html', import.meta.url).href
const key = 'tillwise-1'
const button = (page, name) => page.getByRole('button', { name, exact: true })
const read = (page) => page.evaluate((key) => localStorage.getItem(key), key)
const write = (page, raw) =>
  page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [key, raw])

async function open(t) {
  const context = await browser.newContext({
    offline: true,
    viewport: { width: 375, height: 812 },
  })
  t.after(() => context.close())
  context.setDefaultTimeout(3000)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  t.after(() => assert.deepEqual(errors, []))
  await page.goto(url)
  await button(page, 'Check UPI').waitFor()
  return page
}

test('phone split basket, partial return and settlement keep the account and amounts separate', async (t) => {
  const page = await open(t)
  await page.setViewportSize({ width: 360, height: 800 })
  const click = (name) => button(page, name).click()
  const dlg = page.getByRole('dialog')
  await click('Sell items')
  await page.getByLabel('Quantity of Bath soap').fill('2')
  await click('Review sale · ₹90')
  await click('Split')
  await dlg.locator('input[inputmode=decimal]').fill('30')
  await dlg.getByText(/Cash ₹60.*UPI ₹30/).waitFor()
  assert.ok(await button(page, 'Record split sale').isDisabled())
  assert.ok(await dlg.evaluate((d) => d.scrollWidth <= d.clientWidth))
  await dlg.getByRole('checkbox').check()
  await click('Record split sale')
  await page.reload()
  await page.locator('.counter-launch').click()
  await click('Returns')
  await dlg.getByLabel(/Bath soap/).fill('1')
  await click('Return to stock')
  await dlg.getByText(/Refund · Cash · ₹45/).waitFor()
  await click('Confirm and save')
  await page.reload()
  await page.locator('.owner-notice').click()
  await page.getByText('UPI settlement', { exact: true }).click()
  await page.getByLabel('UPI received (₹)').fill('14930')
  await page.getByLabel('Fees (₹)').fill('10')
  await page.getByLabel('Deposited in bank (₹)').fill('14920')
  await page.getByText(/Gaps.*₹0.*₹0.*₹0/).waitFor()
  await click('Save settlement check')
  await page.reload()
  const d = JSON.parse(await read(page)).demo.days[dateKey()]
  assert.equal(d.settlement.received, 1492000)
  assert.equal(d.entries.find((e) => e.returnOf).amount, 4500)
  assert.equal(d.entries.find((e) => e.splitUpi).splitUpi, 3000)
  assert.equal(d.upi, 1490000)
})
test('staff screen hides reports, ends with blind handover and requires owner password', async (t) => {
  const page = await open(t)
  page.context().setDefaultTimeout(7000)
  const click = (name) => button(page, name).click()
  await page.locator('.owner-notice').click()
  const tools = page.locator('.owner-tools')
  await tools.getByText('Screen lock and staff').click()
  await click('Screen lock')
  const pass = 'fictional pass only'
  await page.locator('[name=password]').fill(pass)
  await page.locator('[name=confirm]').fill(pass)
  await click('Enable lock')
  await page.getByLabel('Shift label').fill('Evening')
  await click('Start staff counter')
  assert.equal(await page.locator('aside').count(), 0)
  await page.locator('[name=amount]').fill('20')
  await click('Save sale without items')
  await page.getByRole('status').waitFor()
  await page.locator('input[name=cash]').fill('9700')
  await click('Hand over and lock')
  await page.reload()
  assert.doesNotMatch(await page.locator('body').innerText(), /9,700|Sharma/)
  await page.locator('[name=password]').fill('wrong-password')
  await click('Unlock book')
  await page.getByRole('alert').waitFor()
  await page.locator('[name=password]').fill(pass)
  await click('Unlock book')
  await page.locator('.owner-notice').click()
  await tools.getByLabel('Owner recount (₹)').fill('9700')
  await click('Save and compare counts')
  await tools.getByText(/Evening.*9,700.*9,700.*9,700/).waitFor()
  const day = JSON.parse(await read(page)).demo.days[dateKey()]
  assert.equal(day.cash, 948000)
  assert.equal(day.handovers[0].review.cash, 970000)
  assert.ok(!(await read(page)).includes(pass))
})
test('opted-in payment reminder survives offline reload without posting a sale', async (t) => {
  const page = await open(t)
  await page.route('https://tillwise.invalid/', (r) =>
    r.fulfill({ path: fileURLToPath(url), contentType: 'text/html' }),
  )
  await page.goto('https://tillwise.invalid/')
  await page.evaluate(() => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = (e) => {
      if (e.data === 'ready')
        port1.postMessage(
          JSON.stringify({
            rows: [
              {
                token: crypto.randomUUID(),
                at: Date.now(),
                demo: true,
                paise: 12345,
                source: 'fictional-source',
              },
            ],
            enabled: true,
            listening: true,
          }),
        )
    }
    window.postMessage('local-files', location.origin, [port2])
  })
  await page.locator('.incoming').click()
  await page.getByRole('dialog').getByText('₹123.45').click()
  await page.getByText('Check later', { exact: true }).click()
  await button(page, 'Keep reminder').click()
  await page.reload()
  const book = JSON.parse(await read(page)).demo
  assert.equal(book.reminders.length, 1)
  assert.equal(book.days[dateKey()].entries.length, 14)
  assert.doesNotMatch(await read(page), /fictional-source/)
  await page.locator('.owner-notice').click()
  await button(page, 'Clear reminder only').click()
  assert.deepEqual(JSON.parse(await read(page)).demo.reminders, [])
})

test('encrypted transfer to an empty browser verifies before replacing personal data', async (t) => {
  const first = await open(t),
    second = await open(t),
    pass = 'temporary-test-phrase'
  const personal = freshBook('Transfer test')
  personal.days[dateKey()] = {
    opening: 5500,
    cash: null,
    upi: null,
    locked: false,
    entries: [
      {
        title: 'Demo sale',
        amount: 2000,
        channel: 'cash',
        kind: 'Sale',
        time: '12:23',
        splitUpi: 1250,
        id: 'A',
      },
    ],
  }
  await write(
    first,
    JSON.stringify({ active: 'personal', demo: demoBook(dateKey()), personal }),
  )
  await first.reload()
  for (const p of [first, second]) {
    p.context().setDefaultTimeout(8000)
    if (p === second) {
      await button(p, 'Show menu').click()
      await button(p, 'Sharma Kirana Demo shop').click()
      await button(p, 'Switch to My shop').click()
    }
    for (const n of ['Show menu', 'Settings', 'Backup and restore'])
      await button(p, n).click()
    await p.locator('input[type=password]').fill(pass)
  }
  const file = first.waitForEvent('download')
  await button(first, 'Download encrypted backup').click()
  const buffer = await readFile(await (await file).path())
  assert.ok(!buffer.toString().includes('Transfer test'))
  const before = await read(second)
  await second
    .locator('input[type=file]')
    .setInputFiles({ name: 'test.json', mimeType: 'application/json', buffer })
  await second.getByText(/File checked/).waitFor()
  assert.equal(await read(second), before)
  await second.getByRole('checkbox').check()
  await button(second, 'Restore personal shop').click()
  await second.reload()
  assert.deepEqual(JSON.parse(await read(second)).personal, personal)
})
test('Android-style payment can cover only part of a basket when cash is explicitly added', async (t) => {
  const page = await open(t)
  const click = (name) => button(page, name).click()
  await page.route('https://tillwise.invalid/', (r) =>
    r.fulfill({ path: fileURLToPath(url), contentType: 'text/html' }),
  )
  await page.goto('https://tillwise.invalid/')
  await page.evaluate(() => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = (e) => {
      if (e.data === 'ready')
        port1.postMessage(
          JSON.stringify({
            rows: [
              {
                token: crypto.randomUUID(),
                at: Date.now(),
                demo: true,
                paise: 4500,
              },
            ],
            enabled: true,
            listening: true,
          }),
        )
    }
    window.postMessage('local-files', location.origin, [port2])
  })
  await page.locator('.incoming').click()
  await page.getByRole('dialog').getByText('₹45').click()
  await click('Select items for this payment')
  await page.getByLabel('Quantity of Bath soap').fill('2')
  await click('Also received cash · ₹45')
  assert.ok((await page.locator('input[readonly]').count()) === 1)
  assert.equal(await read(page), null)
  await page.getByRole('checkbox').check()
  await click('Record split sale')
  const entry = JSON.parse(await read(page)).demo.days[dateKey()].entries.find(
    (e) => e.splitUpi,
  )
  assert.equal(entry.amount, 9000)
  assert.equal(entry.splitUpi, 4500)
  assert.equal(entry.lines[0].qty, 2000)
})
test('unreadable records survive reload, download and cancel until explicit reset', async (t) => {
  const page = await open(t)
  const demo = demoBook(dateKey())
  const personal = freshBook('My shop')
  const saved = (changes) =>
    JSON.stringify({ active: 'demo', demo, personal, ...changes })
  const broken = [
    '{}',
    'null',
    '',
    '  {broken ₹500.50\n',
    saved({ demo: { ...demo, days: undefined } }),
    saved({ demo: { ...demo, reports: undefined } }),
    saved({ personal: { ...personal, days: [] } }),
    saved({ active: 'unknown' }),
    saved({ demo: { ...demo, reports: [null] } }),
    saved({
      personal: { ...personal, reports: [{ ...demo.reports[0], day: {} }] },
    }),
  ]
  const original = demo.days[dateKey()]
  for (const change of [
    { entries: [null] },
    { entries: [{ ...original.entries[0], amount: '200' }] },
    { entries: [{ ...original.entries[0], channel: 'missing' }] },
    { cash: {} },
    { corrections: [null] },
    { receiptCheck: { pairs: 3, issues: [null] } },
  ]) {
    broken.push(
      saved({
        demo: { ...demo, days: { [dateKey()]: { ...original, ...change } } },
      }),
    )
  }
  for (const raw of broken) {
    await write(page, raw)
    await page.reload()
    const download = button(page, 'Download saved data')
    await download.waitFor()
    assert.equal(await read(page), raw)
    const file = page.waitForEvent('download')
    await download.click()
    assert.equal(await readFile(await (await file).path(), 'utf8'), raw)
    await button(page, 'Start fresh').click()
    const dialog = page.getByRole('dialog')
    await button(dialog, 'Cancel').click()
    assert.equal(await read(page), raw)
  }
  await button(page, 'Start fresh').click()
  assert.equal(await read(page), broken.at(-1))
  await button(page.getByRole('dialog'), 'Start fresh').click()
  await button(page, 'Check UPI').waitFor()
  const reset = JSON.parse(await read(page))
  assert.deepEqual(reset.personal, personal)
  assert.equal(reset.active, 'demo')
  await page.reload()
  await button(page, 'Check UPI').waitFor()
})

test('1.1.0 books with legacy corrections and snapshots load without a rewrite', async (t) => {
  const page = await open(t)
  const date = dateKey()
  const demo = demoBook(date)
  const day = demo.days[date]
  const milk = day.entries.find((entry) => entry.time === '19:10')
  milk.channel = 'upi'
  day.upi = 1510000
  day.locked = true
  const closedAt = new Date().toISOString()
  // The old format had no receiptCheck, entryId or correction kind.
  day.corrections = [
    {
      title: milk.title,
      amount: milk.amount,
      time: milk.time,
      checkedAt: closedAt,
    },
  ]
  demo.reports.unshift({ date, shop: demo.name, note: '', day, closedAt })
  const raw = JSON.stringify({
    active: 'demo',
    demo,
    personal: freshBook('Legacy shop'),
  })
  await write(page, raw)
  await page.reload()
  await button(page, 'View report').click()
  await page.getByText(/Confirmed Cash → UPI/).waitFor()
  assert.equal(await read(page), raw)
})

test('another tab can trigger recovery and restore a valid book', async (t) => {
  const page = await open(t)
  const other = await page.context().newPage()
  await other.goto(url)
  await button(page, 'Add entry').click()
  await write(other, 'null')
  await button(page, 'Download saved data').waitFor()
  assert.equal(await read(page), 'null')
  await button(page, 'Start fresh').click()
  const restored = JSON.stringify({
    active: 'personal',
    demo: demoBook(dateKey()),
    personal: freshBook('Restored shop'),
  })
  await write(other, restored)
  await button(page, 'Add entry').waitFor()
  assert.equal(await page.getByRole('dialog').count(), 0)
  assert.equal(await read(page), restored)
  await write(other, 'invalid json')
  await button(page, 'Download saved data').waitFor()
  assert.equal(await read(page), 'invalid json')
})

test('a pending save or reset cannot overwrite data changed before the storage event', async (t) => {
  const page = await open(t)
  await button(page, 'Edit opening cash').click()
  await page.locator('[name=reason]').fill('Recount')
  await page.locator('[name=amount]').fill('75')
  // A same-tab write simulates a change before a storage event is delivered.
  await write(page, '{broken')
  await button(page, 'Save').click()
  assert.equal(await read(page), '{broken')
  await button(page, 'Start fresh').click()
  await write(page, 'null')
  await button(page.getByRole('dialog'), 'Start fresh').click()
  assert.equal(await read(page), 'null')
  await button(page, 'Download saved data').waitFor()
  assert.equal(await page.getByRole('dialog').count(), 0)
})

test('the opening balance keeps paise when displayed and reopened for editing', async (t) => {
  const page = await open(t)
  const edit = button(page, 'Edit opening cash')
  const amount = page.locator('[name=amount]')
  await edit.click()
  for (const [value, display] of [
    ['500.50', '₹500.50'],
    ['123456.10', '₹1,23,456.10'],
    ['500', '₹500'],
  ]) {
    await amount.fill(value)
    await page.locator('[name=reason]').fill('Counted again')
    await button(page, 'Save').click()
    await page.locator('.summary').getByText(display, { exact: true }).waitFor()
    await edit.click()
    assert.equal(await amount.inputValue(), value)
  }
})

test('owner sees a shortage offline, can read it and correct it without affecting another shop', async (t) => {
  const page = await open(t)
  const urls = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) urls.push(r.url())
  })
  const desk = () => page.getByRole('button', { name: /^Owner desk/ }).click()
  const click = (name) => button(page, name).click()
  await desk()
  await page.getByText('Cash is ₹200 short', { exact: true }).waitFor()
  await click('Mark as read')
  await page.reload()
  await desk()
  await page.getByText('Read', { exact: true }).waitFor()
  await click('Open day')
  await click('Cash count · ₹9,480')
  await click('Save')
  await page.reload()
  await desk()
  await page.getByText('Cash is ₹200 short', { exact: true }).waitFor()
  await page.getByText('0 unread', { exact: true }).waitFor()
  await click('Open day')
  await click('Cash count · ₹9,480')
  await page.locator('[name=amount]').fill('9580')
  await click('Save')
  await desk()
  await page.getByText('Cash is ₹100 short', { exact: true }).waitFor()
  await button(page, 'Mark as read').waitFor()
  await click('Show menu')
  await click('Sharma Kirana Demo shop')
  await click('Switch to My shop')
  await desk()
  await page.getByText('No outstanding alerts').waitFor()
  await click('Enter cash count')
  await page.locator('[name=amount]').fill('0')
  await click('Save')
  await click('Enter UPI total')
  await page.locator('[name=amount]').fill('0')
  await click('Save')
  await click('Close this day')
  await button(page.getByRole('dialog'), 'Close day').click()
  await page.getByText('No outstanding alerts').waitFor()
  await click('Show menu')
  await click('My shop Personal shop')
  await click('Switch to Sharma Kirana')
  await desk()
  await click('Open day')
  await click('Cash count · ₹9,580')
  await page.locator('[name=amount]').fill('9680')
  await click('Save')
  await desk()
  await page.getByText('No outstanding alerts').waitFor()
  assert.deepEqual(urls, [])
})

test('quick entries keep the selected payment, amount and shop, and hide on locked days', async (t) => {
  const page = await open(t)
  const click = (name) => button(page, name).click()
  const dialog = page.getByRole('dialog')
  await click('Cash sale')
  await button(dialog, '₹50').click()
  await click('Cancel')
  const before = await read(page)
  for (const [name, kind, channel] of [
    ['Cash sale', 'Sale', 'cash'],
    ['UPI sale', 'Sale', 'upi'],
    ['Expense', 'Expense', 'cash'],
    ['Credit sale', 'Credit sale', 'cash'],
  ]) {
    await click(name)
    if (kind === 'Credit sale')
      await dialog.locator('[name=account]').fill('Blue')
    await button(dialog, '₹50').click()
    await click('Save entry')
    const state = JSON.parse(await read(page))
    const entries = state.demo.days[dateKey()].entries
    assert.ok(
      entries.some(
        (e) => e.kind === kind && e.channel === channel && e.amount === 5000,
      ),
    )
    assert.deepEqual(state.personal.days, {})
  }
  const count = JSON.parse(await read(page)).demo.days[dateKey()].entries.length
  assert.equal(
    count,
    (before ? JSON.parse(before).demo : demoBook(dateKey())).days[dateKey()]
      .entries.length + 4,
  )
  await click('Close day')
  await dialog.locator('textarea').fill('Test counts')
  await button(dialog, 'Close day').click()
  await button(page, 'View report').waitFor()
  assert.equal(await button(page, 'Cash sale').count(), 0)
  await click('Reports')
  await page.getByRole('heading', { name: 'Closing reports' }).waitFor()
  await click('Home')
  await button(page, 'View report').waitFor()
})

test('basket sale, confirmed UPI, low stock, reversal and paid restock on a phone', async (t) => {
  const page = await open(t)
  const click = (name) => button(page, name).click()
  const stock = () => page.locator('.stockbar button').first().click()
  const dlg = page.getByRole('dialog')
  await click('Sell items')
  await page.getByLabel('Quantity of Rice').fill('12')
  assert.ok(await dlg.getByText(/Only 8.5/).isVisible())
  await page.getByLabel('Quantity of Rice').fill('1.25')
  await page.getByLabel('Quantity of Bath soap').fill('2')
  await click('Review sale · ₹171.88')
  const tender = dlg.getByLabel(/Cash received/)
  await tender.fill('100')
  assert.ok(await button(page, 'Record cash sale').isDisabled())
  await tender.fill('200')
  await dlg.getByText('Change · ₹28.12').waitFor()
  await button(dlg, 'UPI').click()
  assert.ok(await button(page, 'Record UPI sale').isDisabled())
  await dlg.getByRole('checkbox').check()
  await click('Record UPI sale')
  await page.reload()
  await stock()
  await dlg.getByText('Sold out').waitFor()
  await dlg.getByText(/7.25 kg left/).waitFor()
  await click('Dismiss')
  await click('Entries')
  await page.locator('.tx').filter({ hasText: 'Bath soap' }).click()
  await click('Delete entry')
  await dlg.locator('[name=reason]').fill('Cancelled')
  await click('Delete entry')
  await click('Home')
  await stock()
  await dlg.getByText(/8.5 kg left/).waitFor()
  await click('Restock Bath soap')
  await dlg.locator('[name=qty]').fill('10')
  await dlg.locator('[name=cost]').fill('30')
  await dlg.getByText('Purchase total · ₹300').waitFor()
  await click('Save purchase')
  await stock()
  await dlg.getByText(/12 pc left/).waitFor()
  await click('Edit Bath soap')
  await dlg.getByText('Stock movements').click()
  await dlg.getByText(/Purchase · \+10 pc · ₹300/).waitFor()
  const state = JSON.parse(await read(page))
  assert.ok(
    state.demo.days[dateKey()].entries.some(
      (e) => e.lines && e.kind === 'Expense' && e.amount === 30000,
    ),
  )
  assert.deepEqual(state.personal.days, {})
})

test('personal shop count correction and confirmed backup restore preserve demo', async (t) => {
  const page = await open(t)
  const click = (name) => button(page, name).click()
  const stock = () => page.locator('.stockbar button').first().click()
  const fill = (name, value) => page.locator('[name=' + name + ']').fill(value)
  const settings = async () => {
    await click('Show menu')
    await click('Settings')
    await click('Backup and restore')
  }
  await click('Show menu')
  await click('Sharma Kirana Demo shop')
  await click('Switch to My shop')
  await stock()
  await click('Add product')
  await fill('product', 'Tea')
  await fill('price', '25')
  await fill('opening', '8')
  await click('Save product')
  const before = JSON.parse(await read(page))
  await settings()
  const downloaded = page.waitForEvent('download')
  await click('Download shop backup')
  const path = await (await downloaded).path()
  await click('Dismiss')
  await stock()
  await click('Edit Tea')
  await page.getByText('Correct stock count').click()
  await fill('count', '7')
  await click('Save product')
  await page.getByRole('alert').waitFor()
  await fill('reason', 'Damaged')
  await click('Save product')
  await page.reload()
  await stock()
  await page.getByText(/7 pc left/).waitFor()
  await click('Dismiss')
  await settings()
  const file = page.locator('input[type=file]')
  await file.setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await page.getByRole('alert').waitFor()
  await file.setInputFiles({
    name: 'legacy.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({ format: 'tillwise-shop-1', shop: before.personal }),
    ),
  })
  await page.getByText(/File checked/).waitFor()
  assert.equal(await button(page, 'Restore personal shop').isDisabled(), true)
  assert.equal(
    JSON.parse(await readFile(path, 'utf8')).format,
    'tillwise-shop-2',
  )
  await file.setInputFiles(path)
  await button(page, 'Restore personal shop').waitFor()
  assert.ok(await button(page, 'Restore personal shop').isDisabled())
  await page.getByRole('checkbox').check()
  await click('Restore personal shop')
  await page.reload()
  assert.deepEqual(JSON.parse(await read(page)), before)
})

test('manual barcode lookup and simulated scanner stop after one match, cancel and denial', async (t) => {
  const page = await open(t)
  const click = (name) => button(page, name).click()
  const stock = () => page.locator('.stockbar button').first().click()
  await stock()
  await click('Edit Rice')
  await page.locator('[name=barcode]').fill('036000291452')
  await click('Save product')
  await page.reload()
  await click('Sell items')
  const search = page.getByLabel('Find product')
  await search.fill('0036000291452')
  assert.equal(await page.locator('.stockitem').count(), 1)
  await page.getByLabel('Quantity of Rice').waitFor()
  await click('Dismiss')
  await page.evaluate(() => {
    window.scans = 0
    window.stops = 0
    window.BarcodeDetector = class {
      async detect() {
        return window.scans === 1 ? [{ rawValue: '036000291452' }] : []
      }
    }
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: async () => {
          window.scans++
          if (window.scans === 3) throw Error('Denied')
          return {
            getTracks: () => [
              {
                stop() {
                  window.stops++
                },
              },
            ],
          }
        },
      },
    })
    Object.defineProperty(HTMLVideoElement.prototype, 'srcObject', { set() {} })
    HTMLVideoElement.prototype.play = async () => {}
  })
  await click('Sell items')
  assert.equal(await page.evaluate(() => window.scans), 0)
  await click('Scan')
  await page.waitForFunction(() => window.stops === 1)
  assert.equal(await search.inputValue(), '036000291452')
  await click('Scan')
  await click('Stop scan')
  await page.waitForFunction(() => window.stops === 2)
  await click('Scan')
  await page.getByText(/Camera unavailable/).waitFor()
  await search.fill('soap')
  await page.getByLabel('Quantity of Bath soap').waitFor()
})

test('customer khata tracks labelled credit and blocks excess collections', async (t) => {
  const page = await open(t)
  const click = (name) => button(page, name).click()
  const dlg = page.getByRole('dialog')
  await click('Credit sale')
  await dlg.locator('[name=account]').fill('Blue')
  await button(dlg, '₹100').click()
  await click('Save entry')
  await page.reload()
  await page.locator('.khata-link').click()
  await click('Collect from Blue')
  await dlg.locator('[name=amount]').fill('101')
  await click('Save entry')
  await page.getByText(/cannot exceed recorded credit/).waitFor()
  await dlg.locator('[name=amount]').fill('25')
  await dlg.locator('[name=channel]').selectOption('upi')
  await click('Save entry')
  await page.reload()
  await page.locator('.khata-link').click()
  await page.getByText('Blue · ₹75 due').click()
  await page.getByText(/UPI received · ₹25/).waitFor()
})

test('360px quick credit blocks description-only sales and keeps the customer balance after reload', async (t) => {
  const page = await open(t)
  await page.setViewportSize({ width: 360, height: 800 })
  const click = (name) => button(page, name).click()
  await click('Show menu')
  await click('Sharma Kirana Demo shop')
  await click('Switch to My shop')
  const before = await read(page)
  await click('Credit sale')
  const dlg = page.getByRole('dialog')
  await dlg.locator('[name=amount]').fill('300')
  await dlg.locator('[name=title]').fill('Sharma ji')
  for (const label of ['', '   ']) {
    await dlg.locator('[name=account]').fill(label)
    await click('Save entry')
    assert.ok(
      await dlg.isVisible(),
      'A description alone must not save quick credit',
    )
    assert.equal(await read(page), before)
  }
  await dlg.locator('[name=account]').fill(' Sharma ji ')
  await dlg.locator('[name=title]').fill('चावल')
  await click('Save entry')
  const state = JSON.parse(await read(page))
  const entries = state.personal.days[dateKey()].entries
  assert.equal(entries.length, 1)
  assert.equal(entries[0].title, 'चावल')
  assert.equal(entries[0].account, 'Sharma ji')
  assert.deepEqual(state.demo, JSON.parse(before).demo)
  await page.reload()
  await page.locator('.khata-link').click()
  await page.getByText('Sharma ji · ₹300 due').waitFor()
  await click('Collect from Sharma ji')
  await dlg.locator('[name=amount]').fill('100')
  await click('Save entry')
  await page.reload()
  await page.locator('.khata-link').click()
  await page.getByText('Sharma ji · ₹200 due').waitFor()
})

test('360px Add entry explains unlinked credit and leaves it outside customer balances', async (t) => {
  const page = await open(t)
  await page.setViewportSize({ width: 360, height: 800 })
  await button(page, 'Add entry').click()
  const dlg = page.getByRole('dialog')
  await dlg.getByLabel('Entry type').selectOption('Credit sale')
  assert.match(await dlg.innerText(), /without a customer label/i)
  await dlg.locator('[name=amount]').fill('50')
  await dlg.locator('[name=title]').fill('Tea')
  await button(dlg, 'Save entry').click()
  const entries = JSON.parse(await read(page)).demo.days[dateKey()].entries
  const sale = entries.find(
    (e) => e.title === 'Tea' && e.kind === 'Credit sale',
  )
  assert.equal(sale.amount, 5000)
  assert.equal(sale.account, undefined)
})

test('360px home text is at least 12px without sideways scrolling', async (t) => {
  const page = await open(t)
  await page.setViewportSize({ width: 360, height: 800 })
  const small = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.body.querySelectorAll('*')]
      .filter(
        (el) =>
          el.checkVisibility() &&
          parseFloat(getComputedStyle(el).fontSize) < 12 &&
          [...el.childNodes].some(
            (n) => n.nodeType === 3 && n.textContent.trim(),
          ),
      )
      .map((el) => el.textContent.trim())
  })
  assert.deepEqual(small, [])
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  )
})

test('360px UPI instructions explain payment app CSV conversion before import', async (t) => {
  const page = await open(t)
  await page.setViewportSize({ width: 360, height: 800 })
  await button(page, 'Check UPI').click()
  const text = await page.getByRole('dialog').innerText()
  assert.match(text, /convert.*payment app.*export/i)
  assert.match(text, /date,time,amount,reference/)
})

test('360px guide distinguishes hosted loading from the offline download', async (t) => {
  const page = await open(t)
  await page.setViewportSize({ width: 360, height: 800 })
  await button(page, 'Show menu').click()
  await button(page, 'How it works').click()
  const text = await page.getByRole('dialog').innerText()
  assert.match(text, /website needs internet/i)
  assert.match(text, /index\.html/i)
})

test('monthly report keeps the sale cost and the supplier after a price edit', async (t) => {
  const page = await open(t)
  const click = (name) => button(page, name).click()
  const stock = () => page.locator('.stockbar button').first().click()
  const dlg = page.getByRole('dialog')
  const setCost = async (value) => {
    await stock()
    await click('Edit Rice')
    await dlg.locator('[name=unitCost]').fill(value)
    await click('Save product')
  }
  await setCost('40')
  await click('Sell items')
  await page.getByLabel('Quantity of Rice').fill('1.25')
  await click('Review sale · ₹81.88')
  await click('Record cash sale')
  await setCost('42')
  await stock()
  await click('Restock Rice')
  await dlg.locator('[name=qty]').fill('2')
  await dlg.locator('[name=cost]').fill('42')
  await dlg.locator('[name=note]').fill('Depot')
  await click('Save purchase')
  await page.reload()
  await click('Reports')
  await click('Monthly')
  await dlg.getByText('Depot · ₹84').waitFor()
  await dlg.getByText('₹31.88', { exact: true }).waitFor()
  await dlg.getByText('₹81.88', { exact: true }).waitFor()
})

test('375 px dashboard has 24 px targets, unchanged icons and no horizontal overflow', async (t) => {
  const page = await open(t)
  await page.evaluate(() => document.fonts.ready)
  const sizes = await page.locator('button:visible').evaluateAll((buttons) =>
    buttons.map((button) => {
      const { width, height } = button.getBoundingClientRect()
      return {
        name: button.getAttribute('aria-label') || button.innerText,
        width,
        height,
        icon: button.querySelector('svg')?.clientWidth,
      }
    }),
  )
  assert.deepEqual(
    sizes.filter(({ width, height }) => width < 24 || height < 24),
    [],
  )
  for (const [name, width] of Object.entries({
    'Edit opening cash': 13,
    'Explain expected balance': 15,
    'Explain summary': 16,
    'Show menu': 18,
    'Previous day': 15,
    'Next day': 15,
    'Check UPI': 0,
    'Review difference': 16,
  })) {
    const target = sizes.find((item) => item.name === name)
    assert.ok(target, name)
    assert.equal(target.icon, width, name)
  }
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    375,
  )
})

test('Hindi works offline, survives reload and keeps credit, notes and form values intact', async (t) => {
  const page = await open(t)
  await page.setViewportSize({ width: 360, height: 800 })
  const click = (label) => button(page, label).click()
  const dlg = page.getByRole('dialog')
  const original = await read(page)
  await click('हिन्दी में देखें')
  await button(page, 'नकद बिक्री').waitFor()
  assert.equal(await read(page), original)
  await page.reload()
  await button(page, 'उधार').waitFor()
  assert.equal(await page.locator('html').getAttribute('lang'), 'hi')
  await click('उधार')
  await dlg.locator('[name=account]').fill('Cash')
  await dlg.locator('[name=title]').fill('चाय')
  await dlg.locator('[name=amount]').fill('1,250.50')
  await click('एंट्री सहेजें')
  await click('ग्राहक खाता ₹1,250.50 बकाया')
  await click('वसूली करें · Cash')
  await dlg.locator('[name=amount]').fill('250')
  await dlg.locator('[name=channel]').selectOption('upi')
  await click('एंट्री सहेजें')
  await click('नई एंट्री')
  await dlg.getByLabel('एंट्री का प्रकार').selectOption({ label: 'खर्च' })
  await dlg.locator('[name=amount]').fill('10')
  await click('एंट्री सहेजें')
  const saved = await read(page)
  const entries = JSON.parse(saved).demo.days[dateKey()].entries
  assert.ok(
    entries.some(
      (e) =>
        e.account === 'Cash' &&
        e.kind === 'Credit sale' &&
        e.title === 'चाय' &&
        e.amount === 125050,
    ),
  )
  assert.ok(
    entries.some(
      (e) =>
        e.account === 'Cash' &&
        e.kind === 'Collection' &&
        e.channel === 'upi' &&
        e.amount === 25000,
    ),
  )
  assert.ok(entries.some((e) => e.kind === 'Expense' && e.amount === 1000))
  await click('View in English')
  await button(page, 'Customer khata ₹1,000.50 due').waitFor()
  assert.equal(await read(page), saved)
  assert.equal(await page.locator('html').getAttribute('lang'), 'en')
})

test('Hindi receipt comparison, closing and report download preserve the original book', async (t) => {
  const page = await open(t)
  const click = (name) => button(page, name).click()
  const dlg = page.getByRole('dialog')
  await click('हिन्दी में देखें')
  await click('UPI जाँचें')
  await click('डेमो रसीदें आज़माएँ')
  await dlg.getByRole('checkbox').check()
  await dlg.getByRole('button', { name: /UPI में बदलकर सहेजें/ }).click()
  await click('दिन बंद करें')
  await dlg.locator('textarea').fill('परीक्षण')
  await button(dlg, 'दिन बंद करें').click()
  await click('रिपोर्ट देखें')
  const download = page.waitForEvent('download')
  await click('रिपोर्ट डाउनलोड करें')
  const report = await readFile(await (await download).path(), 'utf8')
  assert.match(report, /दिन की टिप्पणी: परीक्षण/)
  assert.doesNotMatch(report, /SAMPLE-/)
  await click('बंद करें')
  const saved = await read(page)
  await click('View in English')
  await click('View report')
  await dlg.getByText('परीक्षण').waitFor()
  assert.equal(await read(page), saved)
})

test('Hindi phone layouts fit and translated product units save their stable values', async (t) => {
  const page = await open(t)
  await button(page, 'हिन्दी में देखें').click()
  for (const width of [320, 360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 820 })
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      String(width),
    )
  }
  await page.setViewportSize({ width: 360, height: 800 })
  await page.locator('.stockbar button').first().click()
  await button(page, 'सामान जोड़ें').click()
  const dlg = page.getByRole('dialog')
  await dlg.locator('[name=product]').fill('चावल')
  await dlg.locator('[name=unit]').selectOption({ label: 'किलो' })
  await dlg.locator('[name=price]').fill('90')
  await button(dlg, 'सामान सहेजें').click()
  assert.ok(
    JSON.parse(await read(page)).demo.products.some(
      (p) => p.name === 'चावल' && p.unit === 'kg',
    ),
  )
})

test('opening CSV previews before save, item checkout and monthly CSV reconcile after reload', async (t) => {
  const page = await open(t)
  const click = (name) => button(page, name).click()
  await click('Show menu')
  await click('Sharma Kirana Demo shop')
  await click('Switch to My shop')
  await page.locator('.stockbar button').first().click()
  await page.locator('summary').filter({ hasText: 'Opening stock CSV' }).click()
  const before = await read(page)
  await page.getByLabel('Choose stock CSV').setInputFiles({
    name: 'stock.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'product,unit,opening,rate\nRice,kg,10,65.50\nSoap,pc,3,20',
    ),
  })
  await button(page, 'Apply opening stock').waitFor()
  assert.equal(await read(page), before)
  await click('Apply opening stock')
  await page.reload()
  await click('Sell items')
  await page.getByLabel('Quantity of Rice').fill('1.25')
  await click('Review sale · ₹81.88')
  await click('Record cash sale')
  await click('Reports')
  await click('Monthly')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /Download stock CSV/ }).click()
  const data = await readFile(await (await download).path(), 'utf8')
  assert.match(data, /Rice,kg,65\.50,10,0,1\.25,81\.88,0,8\.75/)
  assert.match(data, /Soap,pc,20\.00,3,0,0,0\.00,0,3/)
})

test('simulated Android message port isolates shops, requires confirmation and prevents repeat posting', async (t) => {
  const page = await open(t)
  const click = (name) => button(page, name).click()
  assert.equal(await page.locator('.incoming').count(), 0)
  await page.route('https://tillwise.invalid/', (r) =>
    r.fulfill({ path: fileURLToPath(url), contentType: 'text/html' }),
  )
  await page.goto('https://tillwise.invalid/')
  await page.evaluate(() => {
    const { port1, port2 } = new MessageChannel()
    const at = Date.now()
    const rows = [
      { token: crypto.randomUUID(), at, paise: 4500, demo: true },
      {
        token: crypto.randomUUID(),
        at,
        paise: 4200,
        demo: false,
        receiver: 'unknown',
      },
      {
        token: crypto.randomUUID(),
        at,
        paise: 4300,
        demo: false,
        receiver: 'different',
      },
    ]
    port1.onmessage = (e) => {
      if (e.data === 'ready')
        port1.postMessage(
          JSON.stringify({ rows, enabled: true, listening: true }),
        )
      // Simulate the native dismissal of the mismatched alert, then replay confirmed sales.
      else {
        const index = rows.findIndex(
          (r) =>
            r.receiver === 'different' &&
            JSON.parse(e.data).dismiss === r.token,
        )
        if (index !== -1) rows.splice(index, 1)
        port1.postMessage(
          JSON.stringify({ rows, enabled: true, listening: true }),
        )
      }
    }
    window.postMessage('local-files', location.origin, [port2])
  })
  await page.locator('.incoming').click()
  const dlg = page.getByRole('dialog')
  assert.equal(await dlg.getByText('₹42').count(), 0)
  await dlg.getByText('₹45').click()
  assert.equal(await read(page), null)
  assert.ok(await button(page, 'Save UPI sale without items').isDisabled())
  await click('Select items for this payment')
  await page.getByLabel('Quantity of Bath soap').fill('2')
  assert.ok(await button(page, 'Review sale · ₹90').isDisabled())
  await page.getByLabel('Quantity of Bath soap').fill('1')
  await click('Review sale · ₹45')
  await dlg.getByRole('checkbox').check()
  await click('Record UPI sale')
  await dlg.getByText('No payments waiting').waitFor()
  const state = JSON.parse(await read(page))
  const sales = state.demo.days[dateKey()].entries.filter(
    (e) => e.lines?.[0]?.id === 'soap',
  )
  assert.equal(sales.length, 1)
  assert.equal(sales[0].channel, 'upi')
  assert.equal(sales[0].amount, 4500)
  assert.deepEqual(state.personal.days, {})
  await click('Dismiss')
  await click('Show menu')
  await click('Sharma Kirana Demo shop')
  await click('Switch to My shop')
  await page.locator('.incoming').click()
  await dlg.getByText('₹43').click()
  await dlg.getByText(/Different receiving ID/).waitFor()
  assert.equal(await dlg.getByRole('checkbox').count(), 0)
  assert.equal(await button(page, 'Save UPI sale without items').count(), 0)
  await click('Skip · already recorded or not a sale')
  await dlg.getByText('₹42').click()
  await dlg.getByText(/Receiving ID unclear/).waitFor()
  await dlg.getByRole('checkbox').check()
  await click('Save UPI sale without items')
  await dlg.getByText('No payments waiting').waitFor()
  const personal = JSON.parse(await read(page)).personal.days[dateKey()].entries
  assert.equal(personal.length, 1)
  assert.equal(personal[0].amount, 4200)
  assert.equal(personal[0].lines, undefined)
})

test('blind cash count, evidence-only review and unexplained close retain both gaps', async (t) => {
  const page = await open(t)
  const click = (name) => button(page, name).click()
  const dlg = page.getByRole('dialog')
  const date = dateKey()
  const demo = demoBook(date)
  const d = demo.days[date]
  d.cash = null
  d.upi = 1510000
  await write(
    page,
    JSON.stringify({ active: 'demo', demo, personal: freshBook('My shop') }),
  )
  await page.reload()
  await button(page, 'Check UPI').waitFor()
  assert.doesNotMatch(await page.locator('body').innerText(), /₹9,680|₹24,580/)
  await click('Cash count · Enter amount')
  await dlg.locator('[name=amount]').fill('9480')
  await click('Save')
  await click('Review difference')
  await dlg.getByLabel('Recount (₹)').fill('9480')
  await click('Use recount')
  const before = await read(page)
  assert.ok((await dlg.locator('.gap-card').count()) <= 3)
  await dlg
    .locator('.gap-card')
    .filter({ hasText: '19:10' })
    .getByRole('button', { name: 'Yes, review' })
    .click()
  await dlg.locator('[name=amount]').fill('100')
  await click('Save entry')
  assert.equal(await read(page), before)
  await click('Dismiss')
  await click('Close day')
  await click('Mark as unexplained')
  await button(dlg, 'Close day').click()
  await page.reload()
  await click('View report')
  assert.match(
    await dlg.innerText(),
    /Unexplained · Cash ₹200 short · UPI ₹200 over/,
  )
  assert.deepEqual(
    JSON.parse(await read(page)).demo.days[date].entries,
    d.entries,
  )
})

test('Hindi recount before suggestions and changed count saved without editing sales', async (t) => {
  const page = await open(t)
  const click = (name) => button(page, name).click()
  await click('हिन्दी में देखें')
  await click('अंतर जाँचें')
  await page.getByLabel('दोबारा गिनती (₹)').fill('9480')
  await click('नई गिनती रखें')
  const dlg = page.getByRole('dialog')
  await dlg.getByText(/ये सिर्फ़ संभावनाएँ/).waitFor()
  assert.ok(await dlg.evaluate((el) => el.scrollWidth <= el.clientWidth))
  await button(dlg, 'बाद में').first().click()
  await click('अंतर जाँचें')
  await page.getByLabel('दोबारा गिनती (₹)').fill('9680')
  await click('नई गिनती रखें')
  const d = JSON.parse(await read(page)).demo.days[dateKey()]
  assert.equal(d.cash, 968000)
  assert.equal(
    d.entries.length,
    demoBook(dateKey()).days[dateKey()].entries.length,
  )
})

test('Android stock picker handles cancel, bad files and preview without posting', async (t) => {
  const page = await open(t)
  await page.route('https://tillwise.invalid/', (r) =>
    r.fulfill({ path: fileURLToPath(url), contentType: 'text/html' }),
  )
  await page.goto('https://tillwise.invalid/')
  await page.evaluate(() => {
    const { port1, port2 } = new MessageChannel()
    const replies = [
      {},
      { csv: 'abc' },
      { csv: 'product,unit,opening,rate\nDemo biscuits,pack,10,21' },
    ]
    port1.onmessage = (e) => {
      if (e.data === 'ready')
        port1.postMessage(
          JSON.stringify({ rows: [], enabled: false, listening: true }),
        )
      else {
        const { stockRequest } = JSON.parse(e.data)
        port1.postMessage(JSON.stringify({ stockRequest, ...replies.shift() }))
      }
    }
    window.postMessage('local-files', location.origin, [port2])
  })
  await page.locator('.incoming').waitFor()
  const before = await read(page)
  await page.locator('.stockbar button').first().click()
  await page.locator('summary').filter({ hasText: 'Opening stock CSV' }).click()
  const pick = button(page, 'Choose stock CSV')
  await pick.click()
  await pick.click()
  await page.getByText(/Use the stock template/).waitFor()
  await pick.click()
  await page.getByText('Demo biscuits', { exact: true }).waitFor()
  assert.equal(await read(page), before)
  await button(page, 'Apply opening stock').click()
  assert.equal(JSON.parse(await read(page)).demo.products.at(-1).opening, 10000)
})

test('shop assistant reviews credit purchase, sale, supplier payment and refund on mobile', async (t) => {
  const page = await open(t)
  page.context().setDefaultTimeout(6000)
  await page.setViewportSize({ width: 360, height: 800 })
  const click = (name) => button(page, name).click()
  const dlg = page.getByRole('dialog')
  const start = async () => {
    await page.locator('.counter-launch').click()
    await dlg.getByText('Ask or sell').waitFor()
  }
  const save = async () => {
    await click('Confirm and save')
    await dlg.waitFor({ state: 'hidden' })
    await page.reload()
  }
  await click('Show menu')
  await click('Sharma Kirana Demo shop')
  await click('Switch to My shop')
  const before = await read(page)
  await start()
  await click('Supplier bill')
  await dlg.getByLabel('Supplier', { exact: true }).fill('Test supplier')
  await dlg.getByLabel('Invoice number').fill('A1')
  await dlg.locator('textarea').fill('Tea pack 12 15 21')
  await dlg.locator('select').selectOption('credit')
  await click('Review purchase')
  assert.equal(await read(page), before)
  await save()
  await start()
  await dlg.locator('input').first().fill('2 Tea cash')
  await click('Review or ask')
  await save()
  await start()
  await click('Dues')
  await dlg.getByLabel('Paid now').fill('20')
  await click('Review payment')
  await save()
  await start()
  await click('Stock plan')
  await dlg.getByText(/10 pack/).waitFor()
  assert.ok(await dlg.evaluate((d) => d.scrollWidth <= d.clientWidth))
  await click('Returns')
  await click('Return to stock')
  await save()
  const day = JSON.parse(await read(page)).personal.days[dateKey()]
  assert.equal(day.entries.length, 4)
  assert.equal(day.entries.filter((e) => e.returnOf).length, 1)
  await start()
  await click('Dues')
  await dlg.getByText(/Test supplier.*160/).waitFor()
})
