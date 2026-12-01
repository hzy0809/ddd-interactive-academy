import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect } from '@playwright/test'
import { workspace } from './academy-book.mjs'

export async function submitTestDecisions(page, exercise) {
  if (!exercise) return
  for (const step of exercise.steps) {
    await expect(page.locator('.study-option, .decision-rubric')).toHaveCount(0)
    await expect(page.locator('.decision-step > p').last()).toHaveText(step.prompt)
    await page.locator('.written-decision textarea').fill('Automated interaction · 浏览器验收')
    await page.locator('.written-decision button[type=submit]').click()
  }
  await expect(page.locator('.decision-rubric')).toBeVisible()
}

export async function verifyLanguages(browser, url, book) {
  const context = await browser.newContext({ offline: true, locale: 'zh-CN', reducedMotion: 'reduce' })
  const failures = []
  context.on('request', (request) => {
    if (/^(https?|wss?):/.test(request.url())) failures.push(request.url())
  })
  const page = await context.newPage()
  page.on('pageerror', (error) => failures.push(error.message))
  page.on('websocket', (socket) => failures.push(socket.url()))
  page.setDefaultTimeout(5000)
  const profileKey = 'ddd-interactive-academy:v2'
  const previous = {
    last: 19, completed: { 19: true }, notes: { 19: '我的模型 · draft' }, dark: true,
    quizzes: { 19: { answers: {}, best: 2, latest: 1, attempts: 2 } },
  }
  const read = (id, dir) => JSON.parse(readFileSync(
    resolve(workspace, 'src', dir, 'chapters', String(id).padStart(2, '0') + '.json'), 'utf8',
  ))
  const heading = page.getByRole('heading', { level: 1 })
  const button = (name) => page.getByRole('button', { name, exact: true })
  async function pick(value, scope = page) {
    await scope.getByRole('combobox', { name: /^(Course language|课程语言)$/ }).selectOption(value)
    await expect(page.locator('html')).toHaveAttribute('lang', value)
  }
  async function go(route) {
    await page.evaluate((route) => { location.hash = route }, route)
    await expect(page).toHaveURL(url + route)
  }
  try {
    await page.goto(url)
    await page.getByRole('link', { name: '开始学习' }).waitFor()
    // Seed a previous-version profile exactly once, before the migration read.
    await page.evaluate(previous => localStorage.setItem('ddd-interactive-academy:v1', JSON.stringify(previous)), previous)
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
    await page.getByRole('link', { name: '继续学习第 19 章' }).click()
    await page.getByRole('link', { name: '笔记', exact: true }).click()
    await expect(page.locator('#chapter-notes')).toHaveValue(previous.notes[19])
    await expect(button('已完成')).toBeVisible()
    await pick('en')
    await expect(page).toHaveURL(url + '#/chapter/19/notes')
    assert.equal(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).language, profileKey), 'en')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(button('Completed')).toBeVisible()
    await expect(page.locator('#chapter-notes')).toHaveValue(previous.notes[19])
    const profile = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), profileKey)
    assert.deepEqual(profile.previousQuizzes[19], previous.quizzes[19])
    assert.deepEqual(profile.quizzes[19], { answers: {}, best: null, latest: null, attempts: 0 })
    await pick('zh-CN')

    for (const chapter of book.chapters) {
      const zh = read(chapter.id, 'locales/zh-CN')
      const en = read(chapter.id, 'data')
      await go('#/chapter/' + chapter.id)
      await expect(heading).toHaveText(zh.title)
      await expect(page.locator('.chapter-heading p')).toHaveText(zh.subtitle)
      const lastNode = zh.diagram.nodes.length - 1
      const graph = page.locator('.study-diagram')
      await graph.getByRole('button', { name: zh.diagram.nodes[lastNode].label, exact: true }).press('Enter')
      await expect(graph.locator('.study-diagram-detail')).toContainText(zh.diagram.nodes[lastNode].detail)
      const after = page.locator('.study-code-after')
      const index = en.code.annotations.findLastIndex((note) => note.side === 'after')
      const annotation = en.code.annotations[index]
      await after.getByRole('button', { name: new RegExp('第 ' + annotation.line + ' 行') }).click()
      await expect(after.locator('.study-code-callout')).toContainText(zh.code.annotations[index])
      if (chapter.id === 1) {
        await pick('en')
        await expect(graph.locator('.study-diagram-detail')).toContainText(en.diagram.nodes[lastNode].detail)
        await expect(after.locator('.study-code-callout')).toContainText(annotation.text)
        await pick('zh-CN')
      }
      await page.getByRole('link', { name: '原书小节', exact: true }).click()
      await expect(page.locator('.outline-list>button>span')).toHaveText(zh.outline)
      await page.locator('.lesson-tabs a[href$="/quiz"]').click()
      await submitTestDecisions(page, zh.decision)
      for (const [i, question] of en.quiz.entries()) {
        const card = page.locator('.study-question').nth(i)
        await expect(card.getByRole('heading', { level: 4 })).toHaveText(zh.quiz[i].prompt)
        const choice = chapter.id === 1 && i === 0 ? (question.correct + 1) % question.options.length : question.correct
        await card.locator('.study-option').nth(choice).click()
        const feedback = card.locator('.study-feedback')
        await expect(feedback).toHaveAttribute('data-result', choice === question.correct ? 'correct' : 'incorrect')
        await expect(feedback).toContainText(zh.quiz[i].explanation)
        if (chapter.id === 1 && i === 0) {
          await pick('en')
          await expect(card.locator('.study-option').nth(choice)).toHaveAttribute('aria-pressed', 'true')
          await expect(feedback).toContainText(question.explanation)
          await pick('zh-CN')
        }
      }
      await expect(page.locator('.study-quiz-finish')).toContainText(chapter.id === 1 ? '2/3' : '3/3')
    }

    // The printed contents lists Separate Ways on p. 97. Its source heading is actually on p. 98.
    await page.keyboard.press('Control+k')
    let modal = page.getByRole('dialog')
    await modal.getByRole('textbox').fill('Separate Ways')
    await expect(modal.getByRole('button').filter({ hasText: '各行其道' })).toHaveCount(1)
    await pick('en', modal)
    await expect(modal.getByRole('textbox')).toHaveValue('Separate Ways')
    await modal.getByRole('textbox').fill('各行其道')
    await modal.getByRole('button').filter({ hasText: 'Separate Ways' }).click()
    modal = page.getByRole('dialog', { name: 'Book source page' })
    const pdf = './book.pdf#page=' + book.pages[98].pdf
    await expect(modal.getByRole('link', { name: 'Original PDF' })).toHaveAttribute('href', pdf)
    await pick('zh-CN', modal)
    modal = page.getByRole('dialog', { name: '原书页面' })
    await expect(modal.locator('.section-reader-bar')).toContainText('各行其道')
    await expect(modal.locator('.selected-heading')).toHaveText('Separate Ways')
    await expect(modal.locator('p[lang="zh-CN"] mark')).toHaveText('各行其道')
    const paragraph = modal.locator('.source-passage').filter({ hasText: 'If the cost of integration between contexts' })
    await expect(paragraph.locator('p[lang="en"]')).toContainText('technical complexities or political ones')
    await expect(paragraph.locator('p[lang="zh-CN"]')).toContainText('集成成本过高')
    const view = modal.getByRole('combobox', { name: '阅读模式' })
    await view.selectOption('english')
    await expect(paragraph.locator('p[lang="zh-CN"]')).toHaveCount(0)
    await expect(modal.locator('.selected-heading')).toHaveText('Separate Ways')
    await view.selectOption('bilingual')
    await expect(paragraph.locator('p[lang="zh-CN"]')).toContainText('集成成本过高')
    await expect(modal.getByRole('link', { name: '英文原版 PDF' })).toHaveAttribute('href', pdf)
    await button('关闭原文').click()

    await go('#/glossary')
    await page.getByRole('textbox', { name: '搜索术语表' }).fill('conformist')
    await expect(page.locator('.glossary-term h2', { hasText: '遵奉者' })).toHaveCount(1)
    await pick('en')
    await page.getByRole('textbox', { name: 'Search glossary' }).fill('遵奉者')
    await expect(page.locator('.glossary-term h2', { hasText: 'Conformist' })).toHaveCount(1)
    await go('#/flashcards')
    await button('Browse all').click()
    await page.getByRole('combobox', { name: 'Filter by chapter' }).selectOption('7')
    await button('Next').click()
    await button('Reveal definition').click()
    await pick('zh-CN')
    await expect(page.locator('.card-definition')).toHaveText(read(7, 'locales/zh-CN').terms[1].definition)

    await page.setViewportSize({ width: 360, height: 800 })
    await go('#/chapter/3/lab')
    await page.getByRole('radio', { name: '通用子域' }).check()
    await button('检查答案').click()
    await pick('en')
    await expect(page.getByRole('radio', { name: 'Generic' })).toBeChecked()
    await expect(page.locator('.lab-feedback')).toContainText('Best fit · Core')
    await go('#/chapter/19/lab')
    await page.getByLabel('Bid timestamp').selectOption('600')
    await button('Submit to both paths').click()
    await pick('zh-CN')
    await expect(page.locator('.lab-path').first()).toContainText('$100')
    await expect(page.locator('.lab-path').last()).toContainText('$120')
    await go('#/chapter/22/lab')
    await button('发起 $5 充值').click()
    await button('生成事件').click()
    await button('提交另一笔 $5 充值以模拟并发').click()
    await button('追加事件').click()
    await pick('en')
    await expect(page.locator('.lab-feedback[role=status]')).toContainText('Append rejected')
    await button('Retry on current version').click()
    await pick('zh-CN')
    await button('生成事件').click()
    await button('追加事件').click()
    await button('重放事件流').click()
    await expect(page.locator('.lab-feedback').last()).toContainText('重建后的读模型余额 $10')
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
    assert.deepEqual(failures, [], 'Offline bilingual runtime errors or network attempts')
    console.log('Chinese offline: 26 lessons, 654 headings and 78 answers; live language switching, old profiles, dual-language search and the three guided labs passed.')
  } finally {
    await context.close()
  }
}
