import assert from 'node:assert/strict'
import { chromium, expect } from '@playwright/test'
import { loadReaderBook } from './bilingual-book.mjs'

const separateWays = { chapter: 7, title: 'Separate Ways', printed: 98, physical: 144 }
const clientLibrary = { chapter: 22, title: 'Using the C# Client Library', printed: 628, physical: 674 }
const originalLink = 'Original PDF'
const viewerFrameUrl = 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/index.html'

async function openSection(page, url, source) {
  await page.goto(new URL(`#/chapter/${source.chapter}`, url).href)
  await page.getByRole('link', { name: 'Book sections', exact: true }).click()
  await page.locator('.outline-list').getByRole('button').filter({ hasText: source.title }).click()
  return page.getByRole('dialog', { name: 'Book source page' })
}

async function verifyPage(dialog, printed, physical) {
  await expect(dialog.locator('.source-bar')).toContainText(`Book p. ${printed} · PDF ${physical}`)
  await expect(dialog.getByRole('link', { name: originalLink })).toHaveAttribute(
    'href',
    `./book.pdf#page=${physical}`,
  )
}

async function verifyEveryPage(page, url, book) {
  const reader = loadReaderBook(book)
  let pageCount = 0
  let pairs = 0
  for (const chapter of book.chapters) {
    await page.goto(new URL(`#/chapter/${chapter.id}/source`, url).href)
    await page.locator('.outline-list > button').first().click()
    const dialog = page.getByRole('dialog', { name: 'Book source page' })
    const previous = dialog.getByRole('button', { name: 'Previous page' })
    const next = dialog.getByRole('button', { name: 'Next page' })
    const firstSection = chapter.outline[0]
    for (let p = firstSection.headingP ?? firstSection.p; p > chapter.start; p--) await previous.click()
    await expect(previous).toBeDisabled()
    for (let printed = chapter.start; printed <= chapter.end; printed++) {
      const expected = reader.pages[printed]
      await verifyPage(dialog, printed, expected.pdf)
      const actual = await dialog.locator('.source-prose > *').evaluateAll((rows) => rows.map((row) => {
        if (row.matches('pre')) {
          return { kind: row.classList.contains('source-code') ? 'code' : 'literal', en: row.textContent }
        }
        const original = row.querySelector('.selected-heading') ?? row.querySelector('p[lang="en"]')
        return { kind: 'prose', en: original?.textContent, zh: row.querySelector('p[lang="zh-CN"]')?.textContent }
      }))
      assert.deepEqual(actual, expected.blocks, 'Packaged reader blocks at printed p. ' + printed)
      pageCount++
      pairs += actual.filter((block) => block.kind === 'prose').length
      if (printed < chapter.end) await next.click()
    }
    await expect(next).toBeDisabled()
    await dialog.getByRole('button', { name: 'Close source' }).click()
  }
  console.log(`Traversed ${pageCount} packaged reader pages, with ${pairs} exact English–Chinese pairs and their PDF destinations.`)
}

async function verifyNativePdf(url) {
  // Chromium's headless shell does not include the built-in PDF viewer.
  const browser = await chromium.launch({ channel: 'chromium' })
  try {
    const page = await browser.newPage({ offline: true, locale: 'en-US', viewport: { width: 1360, height: 920 } })
    page.setDefaultTimeout(5000)
    for (const source of [separateWays, clientLibrary]) {
      const dialog = await openSection(page, url, source)
      await verifyPage(dialog, source.printed, source.physical)
      const [pdf] = await Promise.all([
        page.waitForEvent('popup'),
        dialog.getByRole('link', { name: originalLink }).click(),
      ])
      await expect(pdf).toHaveURL(new URL(`./book.pdf#page=${source.physical}`, url).href)
      await expect.poll(() => pdf.frames().map((frame) => frame.url()), { timeout: 10000 })
        .toContain(viewerFrameUrl)
      const frame = pdf.frames().find((frame) => frame.url() === viewerFrameUrl)
      const viewer = frame.locator('pdf-viewer')
      const selector = viewer.locator('viewer-page-selector')
      await expect(selector.getByRole('textbox')).toHaveValue(String(source.physical))
      await expect(selector.locator('#pagelength')).toHaveText('795')
      // The native PDF plugin reports the most visible page as a zero-based index.
      await expect.poll(() => viewer.evaluate((element) => element.viewport_?.getMostVisiblePage()))
        .toBe(source.physical - 1)
      await pdf.close()
    }
    console.log(`Chromium ${browser.version()} native PDF viewer rendered pages 144 and 674 from the offline source reader links.`)
  } finally {
    await browser.close()
  }
}

export async function verifySourceReader(browser, url, book) {
  // The printed labels and physical positions were checked directly against the supplied PDF.
  for (const source of [separateWays, clientLibrary]) {
    assert.equal(book.pages[source.printed]?.pdf, source.physical, source.title)
  }
  const context = await browser.newContext({
    offline: true,
    locale: 'en-US',
    viewport: { width: 1360, height: 920 },
    reducedMotion: 'reduce',
  })
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    const failures = []
    page.on('pageerror', (error) => failures.push(error.message))
    page.on('websocket', (socket) => failures.push(socket.url()))
    context.on('request', (request) => {
      if (/^https?:/.test(request.url())) failures.push(request.url())
    })

    const dialog = await openSection(page, url, separateWays)
    const heading = dialog.locator('.selected-heading')
    const passages = dialog.locator('.source-passage')
    const paragraph = passages.filter({ hasText: 'If the cost of integration between contexts' })
    const english = paragraph.locator(':scope > p[lang="en"]')
    const chinese = paragraph.locator(':scope > p[lang="zh-CN"]')
    const view = dialog.getByRole('combobox', { name: 'Reading view' })
    const go = (name) => dialog.getByRole('button', { name, exact: true }).click()
    await verifyPage(dialog, 98, 144)
    await expect(view).toHaveValue('bilingual')
    await expect(heading).toHaveText(separateWays.title)
    await expect(heading).toBeInViewport()
    await expect(english).toContainText('technical complexities or political ones')
    await expect(chinese).toContainText('集成成本过高')
    assert.ok(await passages.evaluateAll((rows) => rows.every((row) => {
      const blocks = [...row.children]
      return blocks.length === 2 && blocks[0].lang === 'en' && blocks[1].lang === 'zh-CN' &&
        blocks.every((block) => block.textContent.trim())
    })), 'Each prose passage should place a nonempty translation with its English original')
    const [enBounds, zhBounds] = await Promise.all([english.boundingBox(), chinese.boundingBox()])
    assert.ok(
      enBounds && zhBounds && zhBounds.x > enBounds.x + enBounds.width && Math.abs(zhBounds.y - enBounds.y) <= 1,
      'The desktop prose sample should align across two columns',
    )

    const distanceFromTop = (locator) => locator.evaluate((element) =>
      Math.abs(element.getBoundingClientRect().top - element.closest('.source-scroll').getBoundingClientRect().top))
    await page.setViewportSize({ width: 390, height: 844 })
    await expect.poll(() => distanceFromTop(heading)).toBeLessThan(40)
    const positionAt = (locator) => locator.evaluate((element) => {
      const scroll = element.closest('.source-scroll')
      scroll.scrollTop += element.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 8
      return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    // Keep the passage the reader has scrolled to, even beyond the cited heading.
    const partnership = passages.locator('p[lang="en"]').filter({ hasText: /^Partnership$/ })
    await positionAt(partnership)
    await page.setViewportSize({ width: 1360, height: 920 })
    await expect.poll(() => distanceFromTop(partnership)).toBeLessThan(40)
    await positionAt(heading)
    const original = await passages.locator(':scope > p[lang="en"]').allTextContents()
    await view.selectOption('english')
    await expect(dialog.locator('.source-translation')).toHaveCount(0)
    await expect(passages.locator(':scope > p[lang="en"]')).toHaveText(original)
    await expect(heading).toBeInViewport()
    await go('Previous section')
    await verifyPage(dialog, 97, 143)
    await expect(heading).toHaveText('Open Host Service')
    await expect(dialog.locator('.source-literal[lang="en"]').filter({ hasText: /^ACL$/ }).first()).toBeVisible()
    await expect(view).toHaveValue('english')
    await go('Next section')
    await verifyPage(dialog, 98, 144)
    await expect(heading).toHaveText(separateWays.title)
    await go('Next section')
    await verifyPage(dialog, 98, 144)
    await expect(heading).toHaveText('Partnership')
    await go('Next page')
    await verifyPage(dialog, 99, 145)
    await expect(dialog.locator('.source-prose')).toContainText('dependent on data or behavior of the upstream end')
    await go('Previous page')
    await verifyPage(dialog, 98, 144)
    await expect(english).toContainText('technical complexities or political ones')
    await expect(view).toHaveValue('english')
    await view.selectOption('bilingual')
    await expect(chinese).toContainText('集成成本过高')

    const codeDialog = await openSection(page, url, clientLibrary)
    await verifyPage(codeDialog, 628, 674)
    await expect(codeDialog.locator('.selected-heading')).toHaveText(clientLibrary.title)
    const code = codeDialog.locator('.source-code > code[lang="en"]')
    const listings = await code.allTextContents()
    assert.ok(listings.some((listing) => listing.startsWith('public class GetEventStore : IEventStore\n{\n    ')),
      'The code sample should preserve the original signature, line breaks and indentation')
    await codeDialog.getByRole('combobox', { name: 'Reading view' }).selectOption('english')
    assert.deepEqual(await code.allTextContents(), listings)

    await page.setViewportSize({ width: 360, height: 800 })
    await openSection(page, url, separateWays)
    await dialog.getByRole('combobox', { name: 'Course language' }).selectOption('zh-CN')
    const mobile = page.getByRole('dialog', { name: '原书页面' })
    await expect(mobile.getByRole('combobox', { name: '阅读模式' })).toHaveValue('bilingual')
    await expect(mobile.getByRole('link', { name: '英文原版 PDF' })).toHaveAttribute('href', './book.pdf#page=144')
    await expect(mobile.locator('.section-reader-bar')).toContainText('各行其道')
    await expect(mobile.locator('.selected-heading')).toHaveText(separateWays.title)
    const mobilePassage = mobile.locator('.source-passage').filter({ hasText: 'If the cost of integration between contexts' })
    const [mobileEnglish, mobileChinese] = await Promise.all([
      mobilePassage.locator('p[lang="en"]').boundingBox(),
      mobilePassage.locator('p[lang="zh-CN"]').boundingBox(),
    ])
    assert.ok(
      mobileEnglish && mobileChinese && mobileChinese.y > mobileEnglish.y + mobileEnglish.height &&
        Math.abs(mobileChinese.x - mobileEnglish.x) <= 1,
      'The mobile prose sample should show Chinese immediately beneath English',
    )
    assert.ok(await mobile.evaluate((element) => {
      const body = element.querySelector('.source-scroll')
      return document.documentElement.scrollWidth <= innerWidth && element.scrollWidth <= element.clientWidth &&
        body.clientHeight > 0 && body.scrollWidth <= body.clientWidth
    }), 'The mobile reader and its scrollable text should fit the viewport')
    await mobile.getByRole('combobox', { name: '课程语言' }).selectOption('en')
    await dialog.getByRole('button', { name: 'Close source' }).click()
    await page.setViewportSize({ width: 1360, height: 920 })
    await verifyEveryPage(page, url, book)
    assert.deepEqual(failures, [], 'Offline source reader runtime errors or network attempts')
    console.log('Offline source reader passed paragraph alignment, heading and page navigation, original-only mode, literal and code preservation, and mobile layout.')
  } finally {
    await context.close()
  }
  await verifyNativePdf(url)
}
