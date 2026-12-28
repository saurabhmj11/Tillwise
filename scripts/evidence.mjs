import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  channel: process.env.CI ? undefined : 'chrome',
})
try {
  const page = await browser.newPage({ offline: true })
  await page.goto(new URL('../docs/evidence-print.html', import.meta.url).href)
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
