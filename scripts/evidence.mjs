import { chromium } from 'playwright'
import { mkdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
})
try {
  const page = await browser.newPage({ offline: true })
  await page.goto(new URL('../docs/evidence-print.html', import.meta.url).href)
  const ledger = await readFile(new URL('../docs/run-ledger.md', import.meta.url), 'utf8')
  const runs = ledger.split(/\r?\n/).filter(line => /^\| 20\d\d-/.test(line)).map(line => {
    const [, date, stage, task, model, effort, , , , revision] = line.split('|').map(s => s.trim())
    const commit = revision.match(/\b[a-f0-9]{7}\b/)?.[0]
    assert.ok(commit && model && effort, 'Incomplete ledger row for ' + task)
    const label = commit === '377f0f8'
      ? (stage === 'Review' ? '1.4.1 · Codex review' : '1.4.1 · Alert fix')
      : task
    return [date, label, model, effort, commit]
  })
  await page.evaluate(rows => {
    const body = document.getElementById('runs')
    for (const [, ...cells] of rows) {
      const row = body.insertRow()
      for (const value of cells) row.insertCell().textContent = value
    }
  }, runs.sort(([a], [b]) => a.localeCompare(b)))
  await page.emulateMedia({ media: 'print' })
  const errors = await page.evaluate(async () => {
    await document.fonts.ready
    const overflow = [...document.querySelectorAll('article')].filter(
      (el) =>
        el.lastElementChild.previousElementSibling.getBoundingClientRect()
          .bottom >=
        el.lastElementChild.getBoundingClientRect().top - 8,
    )
    const broken = [...document.images].filter((img) => !img.naturalWidth)
    return [...overflow, ...broken].map((el) => el.id || el.src)
  })
  assert.deepEqual(errors, [])
  await mkdir('output/pdf', { recursive: true })
  await page.pdf({
    path: 'output/pdf/Tillwise-Evidence.pdf',
    printBackground: true,
    preferCSSPageSize: true,
    tagged: true,
  })
} finally {
  await browser.close()
}
