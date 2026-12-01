import assert from 'node:assert/strict'
import { expect } from '@playwright/test'

const v1Key = 'ddd-interactive-academy:v1'
const v2Key = 'ddd-interactive-academy:v2'
const keep = [3, 10, 20, 24, 25]
const chapters = Array.from({ length: 26 }, (_, i) => i + 1)
const baseline = { en: [63, 25], 'zh-CN': [51, 21] }
const calibration = {
  en: [
    'Free delivery starts at $60. The goods cost $61 and a $2 discount applies. Can customer service promise free delivery? Explain your reasoning.',
    'Now change only the discount to $0.50. Can customer service promise free delivery? Explain your reasoning.',
  ],
  'zh-CN': [
    '免运费从 $60 开始。商品价格为 $61，优惠 $2。客服能承诺免运费吗？请解释你的推理。',
    '现在只将优惠改为 $0.50。客服能承诺免运费吗？请解释你的推理。',
  ],
}

const options = page => page.locator('.study-option')
const rubric = page => page.locator('.decision-rubric')
const exercise = page => page.locator('.written-decision')
const prompts = page => exercise(page).locator('.decision-step > p')
const draft = page => exercise(page).locator('form textarea')
const submit = page => exercise(page).locator('form button[type=submit]')
const committed = page => exercise(page).locator('.submitted-decision p')
const languagePicker = page => page.getByRole('combobox', { name: /^(Course language|课程语言)$/ })
const quizRoute = (url, id) => `${url}#/chapter/${id}/quiz`

async function withOfflinePage(browser, language, run) {
  const context = await browser.newContext({
    offline: true, locale: language === 'en' ? 'en-US' : language, reducedMotion: 'reduce',
  })
  try {
    const failures = []
    context.on('request', request => {
      if (/^(https?|wss?):/.test(request.url())) failures.push(request.url())
    })
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    page.on('pageerror', error => failures.push(error.message))
    page.on('websocket', socket => failures.push(socket.url()))
    const result = await run(page)
    assert.deepEqual(failures, [], `Decision check browser errors or network requests (${language})`)
    return result
  } finally {
    await context.close()
  }
}

async function goQuiz(page, url, id, language) {
  await page.goto(quizRoute(url, id))
  const name = language === 'en' ? 'Chapter ' + String(id).padStart(2, '0') : `第 ${id} 章`
  await expect(page.locator('.breadcrumbs strong')).toHaveText(name)
  await expect(page.locator('.study-quiz')).toBeVisible()
}

async function gated(page) {
  // An element hidden by CSS would still fail this check.
  await expect(page.locator('.study-question, .study-option, .decision-rubric, .prior-quiz li')).toHaveCount(0)
}

async function readProfile(page, key = v2Key) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)), key)
}

async function commit(page, text) {
  await draft(page).fill(text)
  await submit(page).click()
}

async function verifyCalibrationAndHistory(browser, url) {
  // These positions and option strings come from the published first edition, independently of the migration registry.
  const old = {
    language: 'en', dark: true, last: 2, completed: { 2: true },
    notes: { 2: 'Prior learner note · 保留原样' }, quizzes: {
      2: { answers: { 0: 1, 1: 0, 2: 0 }, best: 3, latest: 2, attempts: 2 },
      3: { answers: { 0: 0 }, best: 2, latest: 1, attempts: 2 },
    },
  }
  const first = [
    '  Ask the delivery expert which total controls. Before discount: $61, qualifies. After it: $59, fails.\nI would wait for confirmation.  ',
    'Both $61 and $60.50 qualify. The policy question remains open. · 两种金额均达门槛',
  ]
  const second = ['Second attempt, first case.', 'Second attempt, changed discount.']
  const previousQuiz = page => page.locator('.prior-quiz')
  const status = page => rubric(page).locator('p[role=status]')
  const quizzes = page => page.locator('.study-question')
  const chooseLocale = async (page, language) => {
    await languagePicker(page).selectOption(language)
    await expect(page.locator('html')).toHaveAttribute('lang', language)
  }

  await withOfflinePage(browser, 'en', async page => {
    await page.addInitScript(({ key, profile }) => {
      if (sessionStorage.getItem('seeded-v1')) return
      localStorage.setItem(key, JSON.stringify(profile))
      sessionStorage.setItem('seeded-v1', 'yes')
    }, { key: v1Key, profile: old })
    await goQuiz(page, url, 2, 'en')
    assert.equal(await readProfile(page), null, 'Reading an existing v1 chapter does not require a v2 write')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await previousQuiz(page).locator('summary').click()
    await expect(previousQuiz(page)).toContainText('Best 3/3 · Latest 2/3 · Attempts 2')
    await gated(page)
    await expect(prompts(page)).toHaveText([calibration.en[0]])
    await expect(submit(page)).toBeDisabled()

    await draft(page).fill(' \t\n ')
    await expect(submit(page)).toBeDisabled()
    await draft(page).press('Tab')
    await page.keyboard.press('Enter')
    await gated(page)
    await expect(committed(page)).toHaveCount(0)
    const migrated = await readProfile(page)
    assert.deepEqual(migrated.previousQuizzes, { 2: old.quizzes[2] })
    assert.deepEqual(migrated.quizzes, {
      2: { answers: { 0: 1, 1: 0 }, best: null, latest: null, attempts: 0 }, 3: old.quizzes[3],
    })
    assert.deepEqual(migrated.completed, old.completed)
    assert.deepEqual(migrated.notes, old.notes)
    assert.equal(migrated.dark, true)
    assert.equal(migrated.last, 2)
    assert.deepEqual(await readProfile(page, v1Key), old)

    await draft(page).fill(first[0])
    await page.getByRole('link', { name: 'Notes', exact: true }).click()
    await expect(page.locator('#chapter-notes')).toHaveValue(old.notes[2])
    await expect(page.getByRole('button', { name: 'Completed', exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Quiz', exact: true }).click()
    await chooseLocale(page, 'zh-CN')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
    await expect(draft(page)).toHaveValue(first[0])
    await expect(prompts(page)).toHaveText([calibration['zh-CN'][0]])
    await gated(page)
    await submit(page).click()
    await expect(prompts(page)).toHaveText(calibration['zh-CN'])
    await expect(committed(page)).toHaveText([first[0]])
    await expect(draft(page)).toHaveValue('')
    await expect(submit(page)).toBeDisabled()
    await gated(page)

    await draft(page).fill(first[1])
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
    await expect(draft(page)).toHaveValue(first[1])
    await expect(committed(page)).toHaveText([first[0]])
    await gated(page)
    await submit(page).click()
    await expect(committed(page)).toHaveText(first)
    await expect(status(page)).toHaveText('自评：0/5')
    await expect(rubric(page).locator('fieldset').nth(0)).toContainText('折后金额 $59 不符合条件')
    await expect(rubric(page).locator('fieldset').nth(1)).toContainText('折后 $60.50')
    await expect(rubric(page).locator('fieldset').nth(1)).toContainText('两种政策都符合免运条件')
    await expect(options(page)).toHaveCount(9)
    await expect(quizzes(page).nth(0).locator('.study-feedback')).toContainText('最终金额 $61')
    await previousQuiz(page).locator('summary').click()
    await expect(previousQuiz(page).locator('li').nth(2)).toHaveText(
      '团队对何为购物篮重复商品存在分歧，下一步应该做什么？ 与专家逐一讨论真实的对比示例 · 回答正确',
    )

    const checks = rubric(page).getByRole('checkbox')
    await checks.first().check()
    await chooseLocale(page, 'en')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(prompts(page)).toHaveText(calibration.en)
    await expect(status(page)).toHaveText('Self-assessment: 1/5')
    await expect(checks.first()).toBeChecked()
    await expect(rubric(page).locator('fieldset').nth(0)).toContainText('ask the delivery-policy expert')
    await expect(rubric(page).locator('fieldset').nth(1)).toContainText('Both totals meet the $60 threshold')
    await previousQuiz(page).locator('summary').click()
    await expect(previousQuiz(page).locator('li').nth(2)).toHaveText(
      'The team disagrees about what counts as a duplicate basket item. What should it do next? Walk through contrasting real examples with an expert · Correct',
    )
    await expect(quizzes(page).nth(2).locator('.study-option[aria-pressed=true]')).toHaveCount(0)
    for (const check of await checks.all()) await check.check()
    await expect(status(page)).toHaveText('Self-assessment: 5/5')
    await expect(page.locator('.study-quiz-finish')).toBeHidden()
    await quizzes(page).nth(2).locator('.study-option').nth(1).click()
    await expect(page.locator('.study-quiz-finish')).toContainText('1/3')

    await page.getByRole('button', { name: 'Retake quiz', exact: true }).click()
    await gated(page)
    await expect(prompts(page)).toHaveText([calibration.en[0]])
    await expect(draft(page)).toHaveValue('')
    await commit(page, second[0])
    await gated(page)
    await commit(page, second[1])
    await expect(status(page)).toHaveText('Self-assessment: 0/5')
    await expect(committed(page)).toHaveText(second)
    await page.getByText('Your first attempt', { exact: true }).click()
    await expect(page.locator('.decision-original')).toHaveText(first)
    for (const [index, choice] of [1, 2, 0].entries()) {
      await quizzes(page).nth(index).locator('.study-option').nth(choice).click()
    }
    await expect(page.locator('.study-quiz-finish')).toContainText('3/3')
    await expect(status(page)).toHaveText('Self-assessment: 0/5')
    const finished = await readProfile(page)
    assert.deepEqual(finished.decisions[2].first, first)
    assert.deepEqual(finished.decisions[2].submitted, second)
    assert.deepEqual(finished.previousQuizzes, { 2: old.quizzes[2] })
    assert.deepEqual(finished.quizzes[2], { answers: { 0: 1, 1: 2, 2: 0 }, best: 3, latest: 3, attempts: 2 })
    assert.deepEqual(await readProfile(page, v1Key), old)

    await goQuiz(page, url, 3, 'en')
    await expect(exercise(page)).toHaveCount(0)
    await expect(previousQuiz(page)).toHaveCount(0)
    await expect(options(page)).toHaveCount(9)
    await expect(quizzes(page).first().locator('.study-option').first()).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.study-quiz-progress')).toContainText('Best score 2/3')
  })
}

async function verifyFileSnapshotOrder(browser, url) {
  await withOfflinePage(browser, 'en', async page => {
    const probe = 'decision-snapshot-order-probe'
    await page.addInitScript(({ probe, key }) => {
      const pending = sessionStorage.getItem(probe)
      if (!pending) return
      const { durable, inTab } = JSON.parse(pending)
      localStorage.setItem(key, JSON.stringify(durable))
      sessionStorage.setItem(key, JSON.stringify(inTab))
      sessionStorage.removeItem(probe)
    }, { probe, key: v2Key })

    await goQuiz(page, url, 2, 'en')
    const first = 'I would ask which total governs before promising free delivery.'
    await commit(page, first)
    await draft(page).fill('Older second-case draft')
    const older = await readProfile(page)
    await draft(page).fill('Newer second-case draft')
    const newer = await readProfile(page)
    assert.ok(newer.revision > older.revision)

    for (const snapshots of [{ durable: older, inTab: newer }, { durable: newer, inTab: older }]) {
      // Stage two real learner snapshots before app startup to reproduce storage skew without a timing race.
      await page.evaluate(({ probe, snapshots }) => sessionStorage.setItem(probe, JSON.stringify(snapshots)),
        { probe, snapshots })
      await page.reload()
      await expect(draft(page)).toHaveValue('Newer second-case draft')
      await expect(committed(page)).toHaveText([first])
      await gated(page)
      assert.deepEqual(await readProfile(page), snapshots.durable)
      assert.deepEqual(await page.evaluate(key => JSON.parse(sessionStorage.getItem(key)), v2Key), snapshots.inTab)
    }
  })
}

function firstLongest(texts) {
  const lengths = texts.map(text => [...text.trim().replace(/\s+/gu, ' ')].length)
  return lengths.indexOf(Math.max(...lengths))
}

async function longestOptionControl(browser, url, language) {
  return withOfflinePage(browser, language, async page => {
    const rows = []
    for (const id of chapters) {
      await goQuiz(page, url, id, language)
      const visibleBefore = await page.locator('.study-option:visible').count()
      if (keep.includes(id)) {
        await expect(exercise(page)).toHaveCount(0)
        await expect(rubric(page)).toHaveCount(0)
        assert.equal(visibleBefore, 9, `${language} Keep chapter ${id} has immediately visible options`)
      } else {
        assert.equal(visibleBefore, 0, `${language} revised chapter ${id} withholds choices`)
        await gated(page)
        for (let step = 0; step < (id === 2 ? 2 : 1); step++) {
          await gated(page)
          await expect(prompts(page)).toHaveCount(step + 1)
          await commit(page, '…')
        }
        await expect(rubric(page)).toBeVisible()
        await expect(rubric(page).getByRole('checkbox', { checked: true })).toHaveCount(0)
        await expect(rubric(page).getByRole('status')).toHaveText(/0\/[1-9]/)
      }

      await expect(page.locator('.study-option:visible')).toHaveCount(9)
      const questions = page.locator('.study-question')
      await expect(questions).toHaveCount(3)
      const scored = []
      for (const question of await questions.all()) {
        const answers = question.locator('.study-option:visible > span:nth-child(2)')
        await expect(answers).toHaveCount(3)
        const choice = firstLongest(await answers.allTextContents())
        await question.locator('.study-option').nth(choice).click()
        const feedback = question.locator('.study-feedback')
        await expect(feedback).toHaveAttribute('data-result', /^(correct|incorrect)$/)
        scored.push({ choice, correct: await feedback.getAttribute('data-result') === 'correct' })
      }
      // The review's control scores the third card even in lessons with a second dilemma.
      await expect(questions.last()).toHaveClass(/\bstudy-dilemma\b/)
      rows.push({ id, visibleBefore, scored })
    }
    const correct = rows.flatMap(row => row.scored).filter(item => item.correct).length
    const dilemmas = rows.filter(row => row.scored[2].correct).map(row => row.id)
    const fullMarks = rows.filter(row => row.scored.every(item => item.correct)).map(row => row.id)
    const visibleOptions = rows.reduce((sum, row) => sum + row.visibleBefore, 0)
    const [oldCorrect, oldDilemmas] = baseline[language]
    console.log(
      `${language} longest options · before writing ${visibleOptions / 3}/78 questions visible · ` +
      `after placeholder ${correct}/78 (${oldCorrect}/78 old), dilemmas ${dilemmas.length}/26 ` +
      `(${oldDilemmas}/26 old) at chapters ${dilemmas.join(', ') || 'none'} · ` +
      `full marks at chapters ${fullMarks.join(', ') || 'none'}.`,
    )
    return { rows, correct, dilemmas, fullMarks, visibleOptions }
  })
}

export async function verifyDecisionRevision(browser, url) {
  await verifyCalibrationAndHistory(browser, url)
  console.log('Chapter 2 sequential commitments, blank input, bilingual draft and rubric, separate scores, retakes, and v1 history passed.')
  await verifyFileSnapshotOrder(browser, url)
  console.log('Immediate file reload chooses the newer course snapshot in either storage location.')
  const measurements = {}
  for (const language of ['en', 'zh-CN']) {
    measurements[language] = await longestOptionControl(browser, url, language)
  }
  return measurements
}
