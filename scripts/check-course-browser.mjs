import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, expect } from '@playwright/test'
import { createServer } from 'vite'
import { loadBook, workspace } from './academy-book.mjs'
import { submitTestDecisions, verifyLanguages } from './check-course-languages.mjs'
import { verifySourceReader } from './check-source-reader-browser.mjs'
import { verifyDecisionRevision } from './check-decision-browser.mjs'
import { verifyWorkedCases } from './check-depth-browser.mjs'
import { verifyWorkbench } from './check-workbench-browser.mjs'
import { verifyLearningEngine } from './check-learning-engine.mjs'

const book = loadBook()
const url = pathToFileURL(resolve(workspace, 'ddd/academy/index.html')).href
const original = readFileSync(
  resolve(workspace, 'ddd/Patterns,Principles and Practices of Domain-Driven Design.pdf'),
)
assert.ok(
  original.equals(readFileSync(resolve(workspace, 'ddd/academy/book.pdf'))),
  'The shipped facsimile differs from the input',
)
const browser = await chromium.launch()
const context = await browser.newContext({
  offline: true,
  locale: 'en-US',
  viewport: { width: 1360, height: 920 },
  reducedMotion: 'reduce',
})
const page = await context.newPage()
page.setDefaultTimeout(5000)
const errors = [],
  network = []
page.on('pageerror', (e) => errors.push(String(e)))
context.on('request', (r) => {
  if (/^(https?|wss?):/.test(r.url())) network.push(r.url())
})
page.on('websocket', (socket) => network.push(socket.url()))
async function go(hash) {
  await page.evaluate((value) => {
    location.hash = value
  }, hash)
  await expect(page).toHaveURL(url + hash)
}
function button(name) {
  return page.getByRole('button', { name, exact: true })
}
async function openSource(p) {
  const dialog = page.getByRole('dialog', { name: 'Book source page' })
  await expect(dialog.locator('.source-bar')).toContainText('Book p. ' + p)
  await expect(dialog.getByRole('link', { name: 'Original PDF' })).toHaveAttribute(
    'href',
    './book.pdf#page=' + book.pages[p].pdf,
  )
  await expect(dialog.locator('.source-prose')).not.toBeEmpty()
  await button('Close source').click()
}
try {
  await page.goto(url)
  await page.getByRole('link', { name: 'Start learning' }).click()
  for (const chapter of book.chapters) {
    const lesson = JSON.parse(
      readFileSync(
        resolve(workspace, 'src/data/chapters/' + String(chapter.id).padStart(2, '0') + '.json'),
        'utf8',
      ),
    )
    await go('#/chapter/' + chapter.id)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(chapter.title)
    const graph = page.locator('.study-diagram')
    const node = lesson.diagram.nodes.at(-1)
    await graph.getByRole('button', { name: node.label, exact: true }).press('Enter')
    await expect(graph.locator('.study-diagram-detail')).toContainText(node.detail)
    const after = page.locator('.study-code-after')
    const note = lesson.code.annotations.filter((a) => a.side === 'after').at(-1)
    await after.getByRole('button', { name: new RegExp('^Explain after line ' + note.line + ':') }).click()
    await expect(after.locator('.study-code-callout')).toContainText(note.text)
    await after.locator('.study-code-callout button').click()
    await openSource(note.p)
    await page.getByRole('link', { name: 'Book sections', exact: true }).click()
    await expect(page.locator('.outline-list>button')).toHaveCount(chapter.outline.length)
    await page.locator('.outline-list>button').last().click()
    await openSource(chapter.outline.at(-1).headingP ?? chapter.outline.at(-1).p)
    await page.getByRole('link', { name: 'Quiz', exact: true }).click()
    await submitTestDecisions(page, lesson.decision)
    for (let i = 0; i < lesson.quiz.length; i++) {
      const q = lesson.quiz[i],
        card = page.locator('.study-question').nth(i)
      const chosen = chapter.id === 1 && i === 0 ? (q.correct + 1) % q.options.length : q.correct
      await card.locator('.study-option').nth(chosen).click()
      await expect(card.locator('.study-feedback')).toHaveAttribute(
        'data-result',
        chosen === q.correct ? 'correct' : 'incorrect',
      )
      await expect(card.locator('.study-feedback')).toContainText(q.explanation)
    }
    await expect(page.getByRole('heading', { name: 'Quiz complete' })).toBeVisible()
  }
  console.log(
    '26 lesson routes, node selection, annotated C# lines, chapter contents, 52 source-page destinations and 78 scored answers passed offline.',
  )

  await go('#/chapter/1/quiz')
  await expect(page.locator('.study-quiz-finish')).toContainText('2/3')
  await button('Retake quiz').click()
  await expect(page.locator('.study-quiz-progress')).toContainText('Best score 2/3')
  const one = JSON.parse(readFileSync(resolve(workspace, 'src/data/chapters/01.json'), 'utf8'))
  await submitTestDecisions(page, one.decision)
  await page.locator('.study-question').first().locator('.study-option').nth(one.quiz[0].correct).click()
  await page.reload()
  await expect(page.locator('.study-quiz-progress')).toContainText('1 of 3 answered')
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await page.locator('#chapter-notes').fill('Model language belongs to a context.')
  await button('Mark complete').click()
  await button('Use dark theme').click()
  await page.reload()
  await expect(page.locator('#chapter-notes')).toHaveValue('Model language belongs to a context.')
  await expect(button('Completed')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await go('#/chapter/2/notes')
  await expect(page.locator('#chapter-notes')).toHaveValue('')
  await button('Use light theme').click()
  await go('#/overview')
  await expect(page.getByRole('link', { name: 'Resume chapter 2' })).toBeVisible()
  await expect(page.getByRole('progressbar', { name: 'Course quiz mastery' })).toHaveAttribute(
    'aria-valuenow',
    '99',
  )
  await page.getByRole('button', { name: 'Explore Part III' }).press('Enter')
  await expect(page.locator('#curriculum-III .chapter-row')).toHaveCount(9)
  await page.keyboard.press('Control+k')
  await page.getByRole('textbox', { name: 'Search the course' }).fill('Separate Ways')
  await page.locator('.search-results button').filter({ hasText: 'Source · chapter 7 · p. 98' }).click()
  await expect(page.locator('.section-reader-bar')).toContainText('Separate Ways')
  await button('Next section').click()
  await expect(page.locator('.section-reader-bar')).not.toContainText('Separate Ways')
  await button('Close source').click()

  await go('#/glossary')
  await page.getByRole('textbox', { name: 'Search glossary' }).fill('conformist')
  await expect(page.locator('.glossary-term').first()).toContainText(/conformist/i)
  await go('#/flashcards')
  await button('Browse all').click()
  await page.getByRole('combobox', { name: 'Filter by chapter' }).selectOption('7')
  const term = await page.locator('.flashcard strong').innerText()
  await button('Reveal definition').press('Enter')
  await expect(page.locator('.definition-term')).toHaveText(term)
  await expect(page.locator('.card-definition')).not.toBeEmpty()
  await button('Next').click()
  await expect(page.locator('.flashcard strong')).not.toHaveText(term)
  console.log(
    'Quiz best/latest and partial attempt, completion, per-chapter notes, resume, theme, search, corrected heading, glossary and flashcards passed.',
  )

  await go('#/chapter/3/lab')
  await page.getByRole('radio', { name: 'Generic', exact: true }).check()
  await button('Check answer').click()
  await expect(page.locator('.lab-feedback')).toContainText('Best fit · Core')
  await button('Try again').click()
  await page.getByRole('radio', { name: 'Core', exact: true }).check()
  await button('Check answer').click()
  await expect(page.locator('.lab-feedback')).toContainText('Correct · Core')
  await go('#/chapter/7/lab')
  const secondExercise = page
    .getByRole('group', { name: 'Choose a mapping exercise' })
    .getByRole('button')
    .nth(1)
  await secondExercise.click()
  await page
    .locator('.lab-choice')
    .filter({ hasText: /Anticorruption/i })
    .click()
  await button('Check answer').click()
  await expect(page.locator('.lab-feedback')).toContainText('Correct')

  await go('#/chapter/19/lab')
  await button('Submit to both paths').click()
  await expect(page.locator('.lab-path').first()).toContainText('$120')
  await page.getByLabel('Bid amount (USD)').fill('140')
  await page.getByLabel('Bid timestamp').selectOption('600')
  await button('Submit to both paths').click()
  await expect(page.locator('.lab-path').first()).toContainText('Invariant holds')
  await expect(page.locator('.lab-path').last()).toContainText('Invariant broken')
  await expect(page.locator('.lab-path').first().locator('dd').first()).toHaveText('$120')
  await expect(page.locator('.lab-path').last().locator('dd').first()).toHaveText('$140')

  await go('#/chapter/22/lab')
  await button('Issue $5 top-up').click()
  await button('Decide event').click()
  await button('Commit competing $5 top-up').click()
  await button('Append event').click()
  await expect(page.locator('.lab-feedback[role=status]')).toContainText('Append rejected')
  await button('Retry on current version').click()
  await button('Decide event').click()
  await button('Append event').click()
  await expect(page.getByRole('region', { name: 'Projected account balance' })).toContainText(
    '2 events behind',
  )
  await button('Advance projection').click()
  await expect(page.getByRole('region', { name: 'Projected account balance' })).toContainText('$5')
  await button('Replay stream').click()
  await expect(page.locator('.lab-feedback').last()).toContainText('Rebuilt read balance $10')
  await expect(
    page.getByRole('region', { name: 'Account and committed event stream' }).locator('ol>li'),
  ).toHaveCount(2)
  console.log(
    'Business classifications, integration choice, at-close invariant, stale-version retry, projection lag and replay passed.',
  )

  await page.setViewportSize({ width: 360, height: 800 })
  await go('#/overview')
  await expect(page.locator('.sidebar')).toBeHidden()
  await button('Open navigation').click()
  await expect(button('Close navigation')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button('Open navigation')).toBeFocused()
  for (const id of [3, 6, 7, 19, 22, 24, 26]) {
    await go('#/chapter/' + id + '/lab')
    await expect(page.locator('.academy-lab')).toBeVisible()
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'Mobile overflow in chapter ' + id,
    )
  }
  assert.deepEqual(errors, [], 'Browser exceptions')
  assert.deepEqual(network, [], 'External network attempts')
  console.log(
    'Seven mobile lab routes and drawer keyboard navigation passed. No runtime errors or HTTP/WebSocket requests during the file-based course run.',
  )
  await verifySourceReader(browser, url, book)
  await verifyLanguages(browser, url, book)
  await verifyDecisionRevision(browser, url)
  await verifyWorkedCases(browser, url, book)
  await verifyWorkbench(browser, url, book)
  await verifyLearningEngine(browser, url, book)
  // Vite's static middleware and a browser opening a local file resolve escaped commas differently.
  const dev = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
  try {
    await dev.listen()
    const origin = 'http://127.0.0.1:' + dev.httpServer.address().port
    const localPage = await browser.newPage()
    await localPage.goto(origin + '/#/chapter/1')
    await localPage.locator('.study-code-after .study-citation').first().click()
    const href = await localPage.getByRole('link', { name: 'Original PDF' }).getAttribute('href')
    const response = await localPage.request.get(new URL(href, origin).href, {
      headers: { range: 'bytes=0-7' },
    })
    assert.equal(response.status(), 206)
    assert.equal((await response.body()).subarray(0, 5).toString(), '%PDF-')
    await localPage.close()
    console.log('The local Vite entry point opens a chapter and serves original PDF bytes at its cited URL.')
  } finally {
    await dev.close()
  }
} finally {
  await browser.close()
}
