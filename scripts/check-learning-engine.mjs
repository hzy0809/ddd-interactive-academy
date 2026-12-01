import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect } from '@playwright/test'
import { workspace } from './academy-book.mjs'
import { submitTestDecisions } from './check-course-languages.mjs'

const profileKey = 'ddd-interactive-academy:v2'
const profile = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), profileKey)
const lesson = id => JSON.parse(readFileSync(resolve(workspace, 'src/data/chapters', String(id).padStart(2, '0') + '.json'), 'utf8'))
const button = (parent, name) => parent.getByRole('button', { name, exact: true })
const wrong = question => (question.correct + 1) % question.options.length

async function checkSchedule(page, url) {
  // March 8 skips an hour in Los Angeles. Midnight still starts a new review day.
  await page.clock.install({ time: new Date('2026-03-07T16:00:00Z') })
  await page.goto(url + '#/overview')
  const badge = page.locator('.review-badge')
  await expect(badge).toHaveText(/Due today\s*10/)
  await badge.click()
  const terms = lesson(1).terms
  const front = page.locator('.flashcard strong')
  const reveal = button(page, 'Reveal definition')
  async function rate(rating) {
    await reveal.click()
    await button(page, rating).click()
  }
  await expect(front).toHaveText(terms[0].term)
  await expect(button(page, 'Mastered')).toHaveCount(0)
  await rate('Mastered')
  await rate('Forgotten')
  await rate('Fuzzy')
  for (let i = 3; i < 10; i++) await rate('Mastered')
  await expect(page.locator('.review-meta')).toContainText('2 cards left today')
  await expect(front).toHaveText(terms[1].term)
  const before = (await profile(page)).reviews
  assert.equal(Object.keys(before).length, 10)
  assert.equal(before['1-0'].dueOn, '2026-03-08')
  assert.equal(before['1-1'].repetitions, 0)
  assert.equal(before['1-1'].ease, 1.7)
  assert.equal(before['1-2'].ease, 2.36)
  await page.reload()
  await expect(page.locator('.review-meta')).toContainText('Follow-up')
  await rate('Mastered')
  await rate('Mastered')
  await expect(page.getByRole('heading', { name: 'You’re caught up for today' })).toBeVisible()
  assert.equal((await profile(page)).reviews['1-1'].repetitions, 0)
  assert.equal((await profile(page)).reviews['1-2'].dueOn, '2026-03-08')
  await page.goto(url + '#/overview')
  await expect(badge).toHaveText(/Due today\s*0$/)
  await page.clock.fastForward(16 * 60 * 60 * 1000 + 1000)
  await expect(badge).toHaveText(/Due today\s*20$/)
  await badge.click()
  await expect(front).toHaveText(terms[0].term)
  await reveal.click()
  await expect(button(page, 'Mastered')).toHaveAccessibleDescription('Review in 6 days')
  await button(page, 'Mastered').click()
  assert.equal((await profile(page)).reviews['1-0'].dueOn, '2026-03-14')
  for (let i = 1; i < 20; i++) await rate('Mastered')
  assert.equal((await profile(page)).reviews['1-1'].dueOn, '2026-03-09', 'Failed recall restarts the 1-day interval')
  await page.clock.fastForward(6 * 24 * 60 * 60 * 1000)
  // Older overdue cards are ahead of the first term. It is the twelfth due card.
  for (let i = 0; i < 11; i++) {
    await expect(front).not.toHaveText(terms[0].term)
    await rate('Mastered')
  }
  await expect(front).toHaveText(terms[0].term)
  await reveal.click()
  await expect(button(page, 'Mastered')).toHaveAccessibleDescription('Review in 17 days')
  await button(page, 'Mastered').click()
  assert.equal((await profile(page)).reviews['1-0'].dueOn, '2026-03-31')
}

async function checkDiagnostics(page, url, book) {
  await page.goto(url + '#/overview')
  const rows = page.locator('.diagnostic-part-list > li')
  await expect(rows.filter({ hasText: 'Unassessed' })).toHaveCount(4)
  async function quiz(id, choices) {
    await page.goto(url + '#/chapter/' + id + '/quiz')
    const item = lesson(id)
    await submitTestDecisions(page, item.decision)
    for (const [i, success] of choices.entries()) {
      const q = item.quiz[i]
      await page.locator('.study-question').nth(i).locator('.study-option').nth(success ? q.correct : wrong(q)).click()
    }
  }
  await quiz(3, [false, true, true])
  await quiz(11, [false])
  await quiz(24, [true])
  await page.goto(url + '#/overview')
  await expect(rows.nth(0)).toContainText('2/3 correct')
  await expect(rows.nth(0)).toContainText('67%')
  await expect(rows.nth(1)).toContainText('0%')
  await expect(rows.nth(2)).toContainText('Unassessed')
  await expect(rows.nth(3)).toContainText('100%')
  const plot = page.getByRole('img', { name: 'Answer accuracy by book part' })
  await expect(plot.locator('circle')).toHaveCount(3)
  await expect(plot.locator('polygon.diagnostic-radar-scores')).toHaveCount(0)
  await quiz(20, [true])
  await page.goto(url + '#/overview')
  await expect(plot.locator('polygon.diagnostic-radar-scores')).toHaveCount(1)
  const original = (await profile(page)).quizzes[3]
  const q = lesson(3).quiz[0]
  await page.locator('.diagnostic-radar a[href="#/mistakes"]').click()
  const pending = page.getByRole('region', { name: 'To review', exact: true })
  const fixed = page.getByRole('region', { name: 'Reviewed', exact: true })
  await pending.getByRole('button').filter({ hasText: q.prompt }).click()
  const practice = page.locator('.diagnostic-practice')
  const options = practice.getByRole('group', { name: 'Answer choices' }).getByRole('button')
  await expect(practice.locator('.diagnostic-feedback')).toBeEmpty()
  await options.nth(wrong(q)).click()
  await expect(practice.locator('.diagnostic-feedback')).toContainText(q.explanation)
  await button(practice, 'Practice this item again').click()
  await expect(practice.locator('.diagnostic-feedback')).toBeEmpty()
  await options.nth(q.correct).click()
  await expect(fixed).toContainText(q.prompt)
  await expect(pending).not.toContainText(q.prompt)
  await button(practice, 'Open book page ' + q.p).click()
  await expect(page.getByRole('link', { name: 'Original PDF' })).toHaveAttribute('href', './book.pdf#page=' + book.pages[q.p].pdf)
  await button(page, 'Close source').click()
  await page.reload()
  await expect(fixed).toContainText('2 misses')
  assert.deepEqual((await profile(page)).quizzes[3], original, 'Single-item practice must preserve the scored chapter attempt')
  await page.goto(url + '#/overview')
  await expect(rows.nth(0)).toContainText('3/3 correct')

  const dilemma = lesson(10).workshop.dilemma
  await page.goto(url + '#/chapter/10/quiz')
  const exercise = page.locator('.practice-dilemma')
  await exercise.getByRole('textbox').fill('I would ask which total determines eligibility.')
  await exercise.locator('button[type=submit]').click()
  await exercise.locator('.practice-choices button').nth(wrong(dilemma)).click()
  const written = (await profile(page)).practice[dilemma.id]
  await page.goto(url + '#/mistakes')
  await pending.getByRole('button').filter({ hasText: dilemma.prompt }).click()
  await expect(options).toHaveCount(0)
  await practice.getByRole('textbox').fill('Recheck the policy against the adjusted basket total.')
  await button(practice, 'Submit and compare choices').click()
  await options.nth(dilemma.correct).click()
  await expect(fixed).toContainText(dilemma.prompt)
  assert.deepEqual((await profile(page)).practice[dilemma.id], written)
  await page.goto(url + '#/overview')
  await expect(rows.nth(0)).toContainText('4/4 correct')
  await expect(rows.nth(0)).toContainText('Coverage 4/31')

  // Restart a gated chapter after the original written commitment. Its previous miss remains independently practicable.
  await page.goto(url + '#/chapter/11/quiz')
  const chapter = lesson(11)
  for (const i of [1, 2]) await page.locator('.study-question').nth(i).locator('.study-option').nth(chapter.quiz[i].correct).click()
  await button(page, 'Retake quiz').click()
  await expect(page.locator('.study-option')).toHaveCount(0)
  await page.goto(url + '#/mistakes')
  await pending.getByRole('button').filter({ hasText: chapter.quiz[0].prompt }).click()
  await options.nth(chapter.quiz[0].correct).click()
  await expect(fixed).toContainText(chapter.quiz[0].prompt)
  assert.deepEqual((await profile(page)).quizzes[11].answers, {})
}

async function markdownDownload(page, label, filename) {
  const event = page.waitForEvent('download')
  await button(page.getByRole('dialog'), label).click()
  const download = await event
  assert.equal(download.suggestedFilename(), filename)
  const stream = await download.createReadStream()
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
}

async function checkRecords(page, url, book) {
  await page.goto(url + '#/overview')
  const dialog = page.getByRole('dialog')
  for (const part of book.parts) {
    const panel = page.locator('#curriculum-' + part.id)
    await panel.locator('.part-row').click()
    const open = panel.getByRole('button', { name: 'Part ' + part.id + ' · ADR / Study summary', exact: true })
    await open.click()
    await expect(dialog).toContainText(part.title)
    await expect(button(dialog, 'Download Markdown')).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(open).toBeFocused()
  }

  await page.goto(url + '#/chapter/19')
  const trigger = button(page, 'ADR / Study summary')
  await trigger.click()
  await expect(button(dialog, 'Download Markdown')).toBeDisabled()
  await dialog.getByLabel('Add a chapter reference').selectOption('19')
  const chapter = book.chapters.find(ch => ch.id === 19)
  const ref = 'Chapter 19: ' + chapter.title + ' (pp. ' + chapter.start + '–' + chapter.end + ')'
  await expect(dialog.getByLabel('Chapter or pattern')).toHaveValue(ref)
  const rationale = 'Reserve one slot in the booking aggregate.\n\n- Confirm once.\n- 验证最后一个席位。'
  await dialog.getByLabel('Project and context').fill('Booking • 两位旅客。同一席位。')
  await dialog.getByLabel('Decision and rationale').fill(rationale)
  const md = await markdownDownload(page, 'Download Markdown', 'ddd-part-iii-adr.md')
  assert.ok(md.includes(ref) && md.includes('## Decision and rationale\n\n' + rationale))
  assert.ok(!md.includes('## Options considered') && !md.includes('#/chapter'))
  await button(dialog, 'Study summary').click()
  await expect(dialog.getByLabel('Chapter or pattern')).toHaveValue('')
  await dialog.getByLabel('Concepts applied').fill('One aggregate owns the reservation.')
  await dialog.getByLabel('Practical next action').fill('Race two customers for the last seat.')
  await page.reload()
  await trigger.click()
  await expect(button(dialog, 'Study summary')).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog.getByLabel('Practical next action')).toHaveValue('Race two customers for the last seat.')
  await button(dialog, 'Close').click()
  await page.locator('.language-picker select').first().selectOption('zh-CN')
  await button(page, 'ADR / 学习总结').click()
  const summary = await markdownDownload(page, '下载 Markdown', 'ddd-part-iii-summary.md')
  assert.match(summary, /^# 学习总结 · 第 III 部分/)
  assert.ok(summary.includes('## 下一步实践\n\nRace two customers for the last seat.'))
  await button(dialog, '架构决策记录 (ADR)').click()
  await expect(dialog.getByLabel('决策与理由')).toHaveValue(rationale)
  await button(dialog, '关闭').click()
  await page.goto(url + '#/chapter/24')
  await button(page, 'ADR / 学习总结').click()
  await expect(dialog.getByLabel('决策与理由')).toHaveValue('')
  await expect(button(dialog, '下载 Markdown')).toBeDisabled()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  // Even on a device that refuses a localStorage write, the user can download the draft in this tab.
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function(key, value) {
      if (this === localStorage) throw new DOMException('Quota exceeded', 'QuotaExceededError')
      return setItem.call(this, key, value)
    }
  })
  await dialog.getByLabel('决策与理由').fill('独立部署查询端。')
  await expect(dialog.getByRole('status')).toContainText('当前标签页')
  const recovered = await markdownDownload(page, '下载 Markdown', 'ddd-part-iv-adr.md')
  assert.ok(recovered.includes('## 决策与理由\n\n独立部署查询端。'))
}

async function checkPriorEdition(page, url) {
  const oldKey = 'ddd-interactive-academy:v1'
  const old = {
    completed: { 2: true }, notes: { 2: 'Keep my original evidence.' },
    quizzes: {
      2: { answers: { 0: wrong(lesson(2).quiz[0]), 2: 1 }, latest: 1, best: 2, attempts: 2 },
      24: { answers: {}, best: 3, latest: 2, attempts: 3 },
    },
  }
  await page.addInitScript(({ key, data }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data))
  }, { key: oldKey, data: old })
  await page.goto(url + '#/mistakes')
  const list = page.getByRole('region', { name: 'To review' })
  await expect(list.getByRole('button')).toHaveCount(1)
  await list.getByRole('button').click()
  await expect(page.getByRole('link', { name: 'Open chapter exercise' })).toBeVisible()
  await expect(page.locator('.diagnostic-choices button')).toHaveCount(0)
  await page.goto(url + '#/overview')
  await expect(page.locator('.diagnostic-part-list > li').last()).toContainText('Unassessed')
  await page.locator('.language-picker select').first().selectOption('zh-CN')
  await page.reload()
  await expect(page.locator('.review-badge')).toHaveText(/今日待复习\s*10/)
  const saved = await profile(page)
  assert.deepEqual(saved.notes, old.notes)
  assert.deepEqual(saved.completed, old.completed)
  assert.deepEqual(saved.previousQuizzes[2], old.quizzes[2])
  assert.deepEqual(saved.quizzes[24], old.quizzes[24])
  assert.deepEqual(Object.keys(saved.diagnostics), ['quiz:2:0'])
  await page.locator('.review-badge').click()
  await button(page, '查看定义').click()
  for (const label of ['忘记', '模糊', '掌握']) await expect(button(page, label)).toBeVisible()
  await button(page, '模糊').click()
  await page.goto(url + '#/mistakes')
  await expect(page.getByRole('heading', { name: '错题本', exact: true })).toBeVisible()
}

export async function verifyLearningEngine(browser, url, book) {
  const checks = [
    [checkSchedule, 1280], [checkDiagnostics, 1280], [checkRecords, 390], [checkPriorEdition, 360],
  ]
  for (const [run, width] of checks) {
    const context = await browser.newContext({
      offline: true, locale: 'en-US', timezoneId: 'America/Los_Angeles',
      viewport: { width, height: 844 }, reducedMotion: 'reduce',
    })
    const issues = []
    try {
      const page = await context.newPage()
      page.setDefaultTimeout(6000)
      page.on('pageerror', error => issues.push(error.message))
      page.on('console', message => { if (message.type() === 'error') issues.push(message.text()) })
      context.on('request', request => {
        if (/^https?:/.test(request.url())) issues.push(request.url())
      })
      page.on('websocket', socket => issues.push(socket.url()))
      await run(page, url, book)
      assert.deepEqual(issues, [], run.name + ' offline browser issues')
    } finally {
      await context.close()
    }
  }
  console.log('Offline learning engine passed SM-2 intervals and midnight rollover, item-level radar and notebook practice, legacy migration, and bilingual per-Part Markdown downloads.')
}
