import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect } from '@playwright/test'
import { workspace } from './academy-book.mjs'
import { submitTestDecisions } from './check-course-languages.mjs'

const profileKey = 'ddd-interactive-academy:v2'
function loadChapter(id, dir) {
  return JSON.parse(readFileSync(resolve(workspace, 'src', dir, 'chapters', String(id).padStart(2, '0') + '.json'), 'utf8'))
}

async function checkLanguage(browser, url, book, lessons, language) {
  const chinese = language === 'zh-CN'
  const context = await browser.newContext({
    offline: true, locale: chinese ? 'zh-CN' : 'en-US', reducedMotion: 'reduce',
    viewport: chinese ? { width: 390, height: 844 } : { width: 1320, height: 900 },
  })
  const errors = []
  context.on('request', request => {
    if (/^(https?|wss?):/.test(request.url())) errors.push(request.url())
  })
  try {
    const page = await context.newPage()
    page.on('pageerror', error => errors.push(error.message))
    page.on('websocket', socket => errors.push(socket.url()))
    const oldQuiz = { answers: { 0: 0 }, best: 2, latest: 1, attempts: 2 }
    const oldProfile = {
      language, revision: 1, completed: { [lessons[0].id]: true }, notes: { [lessons[0].id]: 'Original note · 笔记' },
      quizzes: { [lessons[0].id]: oldQuiz },
    }
    await page.addInitScript(({ key, profile }) => {
      if (!localStorage.getItem(key) && !sessionStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(profile))
    }, { key: profileKey, profile: oldProfile })
    let citations = 0
    async function checkCitations(container, pages) {
      const links = container.locator('.case-sources .study-citation')
      await expect(links).toHaveCount(pages.length)
      for (const [i, p] of pages.entries()) {
        await links.nth(i).click()
        const modal = page.getByRole('dialog')
        await expect(modal.locator('.source-bar strong')).toHaveText(String(p))
        await expect(modal.locator('.source-bar a')).toHaveAttribute('href', './book.pdf#page=' + book.pages[p].pdf)
        await modal.getByRole('button', { name: chinese ? '关闭原文' : 'Close source', exact: true }).click()
        citations++
      }
    }
    for (const lesson of lessons) {
      const localized = chinese ? loadChapter(lesson.id, 'locales/zh-CN') : lesson
      const work = localized.workshop
      await page.goto(url + '#/chapter/' + lesson.id)
      await expect(page.locator('.worked-table')).toHaveCount(work.tables.length)
      for (const [i, table] of work.tables.entries()) {
        const unit = page.locator('.worked-table').nth(i)
        await expect(unit.locator('caption')).toHaveText(table.title)
        await expect(unit.locator('thead th')).toHaveText(table.columns)
        await expect(unit.locator('tbody tr')).toHaveCount(table.rows.length)
        for (const [row, cells] of table.rows.entries()) {
          await expect(unit.locator('tbody tr').nth(row).locator('th,td')).toHaveText(cells)
        }
        await checkCitations(unit, lesson.workshop.tables[i].pages)
      }
      for (const [i, example] of work.examples.entries()) {
        const unit = page.locator('.worked-example').nth(i)
        const original = lesson.workshop.examples[i]
        await expect(unit.locator('li')).toHaveText(example.steps)
        if (original.code) await expect(unit.locator('code')).toHaveText(original.code)
        if (example.formula) await expect(unit.locator('.case-formula')).toHaveText(example.formula)
        await checkCitations(unit, original.pages)
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow in chapter ' + lesson.id)
      await page.locator('.lesson-tabs a[href$="/quiz"]').click()
      await submitTestDecisions(page, localized.decision)
      const exercise = page.locator('.practice-dilemma')
      await expect(exercise.locator('h4')).toHaveText(work.dilemma.prompt)
      await expect(exercise.locator('.practice-choices, .practice-result')).toHaveCount(0)
      const draft = exercise.getByRole('textbox')
      const submit = exercise.locator('button[type=submit]')
      const reasoning = 'First reasoning · 第一次独立作答'
      await draft.fill('  ')
      await expect(submit).toBeDisabled()
      await draft.fill(reasoning)
      if (lesson.id === lessons[0].id) {
        await page.reload()
        await expect(draft).toHaveValue(reasoning)
      }
      await submit.click()
      const options = exercise.locator('.practice-choices button')
      await expect(options).toHaveText(work.dilemma.options)
      await expect(exercise.locator('.practice-result')).toHaveCount(0)
      const correct = lesson.workshop.dilemma.correct
      await options.nth((correct + 1) % work.dilemma.options.length).click()
      await expect(exercise.locator('.practice-result strong')).toHaveText(chinese ? '回答错误' : 'Incorrect')
      await expect(exercise.locator('.practice-result')).toContainText(work.dilemma.explanation)
      await checkCitations(exercise, lesson.workshop.dilemma.pages)
      await exercise.getByRole('button', { name: chinese ? '重做此案例' : 'Retry this case' }).click()
      await expect(exercise.locator('.practice-choices, .practice-result')).toHaveCount(0)
      await draft.fill('Second reasoning · 第二次推理')
      await submit.click()
      await options.nth(correct).click()
      await expect(exercise.locator('.practice-result strong')).toHaveText(chinese ? '回答正确' : 'Correct')
      await exercise.locator('details summary').click()
      await expect(exercise.locator('details p')).toHaveText(reasoning)
    }
    await page.reload()
    await expect(page.locator('.practice-result strong')).toHaveText(chinese ? '回答正确' : 'Correct')
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), profileKey)
    assert.deepEqual(saved.quizzes, oldProfile.quizzes)
    assert.deepEqual(saved.completed, oldProfile.completed)
    assert.deepEqual(saved.notes, oldProfile.notes)
    assert.deepEqual(errors, [])
    return citations
  } finally {
    await context.close()
  }
}

export async function verifyWorkedCases(browser, url, book) {
  const lessons = book.chapters.map(chapter => loadChapter(chapter.id, 'data')).filter(lesson => lesson.workshop)
  if (!lessons.length) return
  for (const language of ['en', 'zh-CN']) {
    const citations = await checkLanguage(browser, url, book, lessons, language)
    console.log(language + ' passed ' + lessons.length + ' enriched lessons, all table cells and examples, ' +
      citations + ' citation destinations, independent written commitments, wrong/right feedback, retakes, and old-profile preservation.')
  }
}
