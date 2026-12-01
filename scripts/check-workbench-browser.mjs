import assert from 'node:assert/strict'
import { expect } from '@playwright/test'

const theatreRoute = '#/workbench/refactoring'
const stormingRoute = '#/workbench/storming'
const stepsIn = (page) => page.getByRole('list', { name: 'Refactoring steps' })

async function navigate(page, url, route) {
  await page.goto(url + route)
  await expect(page).toHaveURL(url + route)
}

async function checkCitations(page, book, buttons, chapter, requiredPages, chinese = false) {
  const labels = await buttons.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('aria-label') || element.textContent),
  )
  const citedPages = labels.map((label) => Number(label?.match(/\d+/)?.[0]))
  assert.ok(citedPages.length > 0, 'The lab shows no citations')
  for (const printed of requiredPages) {
    assert.ok(citedPages.includes(printed), 'Missing book reference to printed p. ' + printed)
  }
  for (const [index, printed] of citedPages.entries()) {
    const owner = book.pages[printed]?.chapter
    assert.ok(
      [chapter].flat().includes(owner),
      'Lab citation has an unexpected chapter for p. ' + printed,
    )
    await buttons.nth(index).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.locator('.source-bar strong')).toHaveText(String(printed))
    const pdfPage = book.pages[printed].pdf
    const pdfHref = new URL(page.url()).protocol === 'file:'
      ? './book.pdf#page=' + pdfPage
      : new RegExp(`\\.pdf#page=${pdfPage}$`)
    await expect(dialog.locator('.source-bar a')).toHaveAttribute('href', pdfHref)
    await expect(dialog.locator('.source-prose')).not.toBeEmpty()
    await dialog.getByRole('button', { name: chinese ? '关闭原文' : 'Close source', exact: true }).click()
  }
  return citedPages
}

async function checkEntryPoints(page, url) {
  const main = page.getByRole('main')
  const navigation = page.getByRole('complementary', { name: 'Course navigation' })
  await navigate(page, url, '#/overview')
  await navigation.locator(`a[href="${theatreRoute}"]`).press('Enter')
  await expect(page).toHaveURL(url + theatreRoute)
  await expect(stepsIn(main)).toBeVisible()
  await navigation.locator(`a[href="${stormingRoute}"]`).click()
  await expect(page).toHaveURL(url + stormingRoute)
  await expect(main.getByTestId('storming-board')).toBeVisible()
  await navigate(page, url, '#/labs')
  for (const route of [theatreRoute, stormingRoute]) {
    await main.locator(`a[href="${route}"]`).click()
    await expect(page).toHaveURL(url + route)
    await navigate(page, url, '#/labs')
  }
  const theatreChapters = { 5: 'rich-model', 18: 'domain-events', 19: 'aggregate', 24: 'cqrs' }
  for (const id of [2, 3, 5, 6, 7, 18, 19, 24]) {
    await navigate(page, url, '#/chapter/' + id)
    const tabs = main.getByRole('navigation', { name: 'Chapter activities' })
    if (id in theatreChapters) {
      const route = `#/chapter/${id}/refactoring`
      await tabs.locator(`a[href="${route}"]`).click()
      await expect(page).toHaveURL(url + route)
      await expect(stepsIn(main)).toBeVisible()
      await expect(main.locator(`[data-scenario="${theatreChapters[id]}"]`)).toHaveAttribute('aria-pressed', 'true')
    }
    if ([2, 3, 6, 7, 19].includes(id)) {
      const route = `#/chapter/${id}/storming`
      await tabs.locator(`a[href="${route}"]`).click()
      await expect(page).toHaveURL(url + route)
      await expect(main.getByTestId('storming-board')).toBeVisible()
    }
  }
}

async function readVisibleDiff(page) {
  const rows = page.locator('[data-diff]')
  await expect(rows.first()).toBeVisible()
  return rows.evaluateAll((elements) =>
    elements.map((row) => ({
      kind: row.dataset.diff,
      code: row.querySelector('code').textContent.replace(/\u00a0/g, ' '),
      before: row.dataset.lineBefore,
      after: row.dataset.lineAfter,
      marker: row.querySelector('.theatre-diff-mark').textContent,
      background: getComputedStyle(row).backgroundColor,
    })),
  )
}

function checkDiff(rows, preceding, label) {
  assert.ok(rows.every(({ kind }) => ['context', 'add', 'remove'].includes(kind)), label + ' diff has an unknown row kind')
  let before = 0
  let after = 0
  for (const row of rows) {
    assert.equal(row.before, preceding && row.kind !== 'add' ? String(++before) : undefined, label + ' old line number')
    assert.equal(row.after, row.kind === 'remove' ? undefined : String(++after), label + ' new line number')
    assert.equal(row.marker, row.kind === 'add' ? '+' : row.kind === 'remove' ? '−' : '', label + ' visible marker')
  }
  const backgrounds = new Map(rows.map((row) => [row.kind, row.background]))
  for (const kind of ['add', 'remove']) {
    if (backgrounds.has(kind)) {
      assert.notEqual(backgrounds.get(kind), backgrounds.get('context'), label + ' ' + kind + ' rows blend into context')
    }
  }
  const current = rows.filter(({ kind }) => kind !== 'remove').map(({ code }) => code)
  assert.ok(current.some((line) => line.trim()), label + ' current code is empty')
  if (preceding) {
    const previous = rows.filter(({ kind }) => kind !== 'add').map(({ code }) => code)
    assert.deepEqual(previous, preceding, label + ' previous side diverges from the preceding snapshot')
    assert.notDeepEqual(current, preceding, label + ' the highlighted change leaves the code unchanged')
    assert.ok(rows.some(({ kind }) => kind !== 'context'), label + ' change is unhighlighted')
  }
  return current
}

async function checkWidth(page, label) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label + ' overflows the viewport')
}

const theatreTracks = {
  'rich-model': {
    chapter: 5, requiredPages: [64, 66],
    decisiveCode: 'return winner.RaiseMaximumTo(max);',
    cases: {
      'late-import': {
        decision: ['Accepted', 'Accepted', 'Rejected', 'Rejected'],
        maximum: ['$95', '$95', '$80', '$80'],
      },
      'legal-raise': {
        decision: 'Accepted', maximum: '$95',
        route: ['Bidding service', 'Auction', 'Auction', 'Auction → WinningBid'],
      },
      'late-live': { decision: 'Rejected', maximum: '$80' },
    },
  },
  aggregate: {
    chapter: 19, requiredPages: [451],
    decisiveCode: 'if (qty > 10) return Rejected;',
    cases: {
      'legacy-over-limit': {
        decision: ['Accepted', 'Accepted', 'Accepted', 'Rejected'],
        quantity: ['11', '11', '11', '4'],
        valid: ['Violated', 'Violated', 'Violated', 'Satisfied'],
      },
      'root-over-limit': { quantity: ['11', '11', '4', '4'] },
      'legal-limit': { decision: 'Accepted', quantity: '10', valid: 'Satisfied' },
    },
  },
  'domain-events': {
    chapter: 18, requiredPages: [406, 412, 419, 420],
    decisiveCode: 'recorded.Add(new(Id));',
    cases: {
      'late-unavailable': {
        delivery: 'Delivered',
        'domain-returned': ['No', 'No', 'Yes', 'Yes'],
        'refund-attempts': '1',
        'refunds-accepted': '0',
        decision: [
          'Refund unavailable error', 'Refund unavailable error', 'Refund unavailable error',
          'Confirmed · refund follow-up required',
        ],
      },
      'on-time': {
        delivery: 'Delivered', 'domain-returned': 'Yes', 'refund-attempts': '0',
        'refunds-accepted': '0', decision: 'Confirmed',
      },
      'late-success': { 'refund-attempts': '1', 'refunds-accepted': '1', decision: 'Confirmed' },
    },
  },
  cqrs: {
    chapter: 24, requiredPages: [675, 678, 679],
    decisiveCode: 'projection.SetGiftBalance(change.Customer, change.Remaining);',
    cases: {
      overdraw: { decision: 'Rejected', 'write-balance': '$50', dashboard: '$50' },
      'valid-redeem': {
        decision: 'Accepted', 'write-balance': '$30', dashboard: ['$30', '$30', '$30', '$50'],
        reply: ['Decision + dashboard', 'Acknowledgement', 'Acknowledgement', 'Acknowledgement'],
        loaded: [
          'Customer incl. contact, loyalty and addresses', 'Customer incl. contact, loyalty and addresses',
          'Gift balance only', 'Gift balance only',
        ],
      },
      'repeat-redeem': {
        decision: 'Accepted → Rejected', 'write-balance': '$20', dashboard: ['$20', '$20', '$20', '$50'],
      },
    },
  },
}

async function runTheatreProbe(page, stage, caseId, metrics) {
  const select = page.getByRole('combobox', { name: 'Behavior case' })
  const previousCase = await select.inputValue()
  await select.selectOption(caseId)
  await expect(select).toHaveValue(caseId)
  if (previousCase !== caseId) {
    await expect(page.locator('[data-outcome="current"]')).toHaveCount(0)
  }
  await page.getByRole('button', { name: 'Run case', exact: true }).click()
  const checkMetrics = async (side, index) => {
    const outcome = page.locator(`[data-outcome="${side}"]`)
    await expect(outcome).toBeVisible()
    for (const [key, values] of Object.entries(metrics)) {
      const value = Array.isArray(values) ? values[index] : values
      const field = outcome.locator(`[data-metric="${key}"] dd`)
      await expect(field, `${caseId} step ${stage + 1} ${side} ${key}`).toHaveText(value)
      const changed = side === 'current' && stage > 0 && Array.isArray(values) && values[index - 1] !== value
      await expect(field).toHaveAttribute('data-changed', String(changed))
    }
  }
  await checkMetrics('current', stage)
  if (stage > 0) await checkMetrics('previous', stage - 1)
}

async function checkTheatre(page, url, book) {
  await navigate(page, url, theatreRoute)
  const citations = page.getByRole('button', { name: /^Open book page \d+$/ })
  const steps = stepsIn(page).locator('[data-stage]')
  const projection = page.getByRole('button', { name: 'Advance projection' })
  for (const [id, track] of Object.entries(theatreTracks)) {
    await page.locator(`[data-scenario="${id}"]`).click()
    await expect(steps).toHaveCount(4)
    const trackPages = new Set()
    const smells = new Set()
    let previous
    for (let stage = 0; stage < 4; stage++) {
      const step = steps.nth(stage)
      if (stage === 0) await step.press('Enter')
      else await page.getByRole('button', { name: 'Next step', exact: true }).click()
      const label = id + ' step ' + (stage + 1)
      await expect(step).toHaveAttribute('data-stage', String(stage))
      await expect(step).toHaveAttribute('aria-current', 'step')
      await expect(page.locator('[data-outcome="current"]')).toHaveCount(0)
      const notes = page.locator('.theatre-stage-notes')
      await expect(notes.locator('dt')).toHaveText(['Smell', 'Purpose', 'Cost'])
      const details = await notes.locator('dd').allTextContents()
      assert.equal(details.length, 3, label + ' stage explanation count')
      assert.ok(details.every((detail) => detail.trim()), label + ' has empty stage explanations')
      smells.add(details[0])
      previous = checkDiff(await readVisibleDiff(page), previous, label)
      for (const printed of await checkCitations(page, book, citations, track.chapter, [])) trackPages.add(printed)
      for (const [caseId, metrics] of Object.entries(track.cases)) {
        await runTheatreProbe(page, stage, caseId, metrics)
        if (id === 'cqrs' && (stage < 3 || caseId === 'overdraw')) {
          await expect(projection).toHaveCount(0)
        }
      }
    }
    assert.equal(smells.size, 4, id + ' repeats an earlier step’s code smell')
    assert.ok(previous.join('\n').includes(track.decisiveCode), id + ' final code does not show the exercised responsibility')
    for (const printed of track.requiredPages) {
      assert.ok(trackPages.has(printed), id + ' misses book evidence on p. ' + printed)
    }
    if (id === 'cqrs') {
      await projection.click()
      const current = page.locator('[data-outcome="current"]')
      await expect(current.locator('[data-metric="dashboard"] dd')).toHaveText('$20')
      await expect(current.locator('[data-metric="write-balance"] dd')).toHaveText('$20')
      await expect(current.locator('[data-metric="decision"] dd')).toHaveText('Accepted → Rejected')
      await expect(projection).toBeDisabled()
      await runTheatreProbe(page, 3, 'repeat-redeem', track.cases['repeat-redeem'])
    }
    await expect(page.getByRole('button', { name: 'Next step', exact: true })).toBeDisabled()
    await page.getByRole('button', { name: 'Previous step', exact: true }).press('Enter')
    await expect(steps.nth(2)).toHaveAttribute('aria-current', 'step')
  }
  await checkWidth(page, 'Desktop refactoring theatre')
}

async function checkStorming(page, url, book) {
  await navigate(page, url, stormingRoute)
  const board = page.getByTestId('storming-board')
  const card = (id) => page.getByTestId('storming-card-' + id)
  const lane = (id) => page.getByTestId('storming-lane-' + id)
  const feedback = (id) => page.getByTestId('storm-feedback-' + id)
  const classify = (id) => page.getByTestId('storm-capability-' + id)
  const classificationFinding = (id) => page.locator('.storm-capability')
    .filter({ has: classify(id) }).locator('[data-level]')
  const move = async (id, laneId) => {
    await card(id).getByRole('combobox').selectOption(laneId)
    await expect(lane(laneId).getByTestId('storming-card-' + id)).toBeVisible()
  }
  await expect(board).toBeVisible()
  await expect(lane('unassigned').getByTestId('storming-card-auction')).toBeVisible()
  await move('place-bid', 'selling')
  await expect(feedback('bid-authority')).toHaveAttribute('data-level', 'waiting')

  // Ch. 19 requires Auction and Winning Bid to be consistent in the same boundary.
  // Co-location alone is insufficient evidence for an unrelated close/fee rule.
  await card('auction').locator('.storm-card-heading').dragTo(lane('listing').getByRole('heading'))
  await expect(lane('listing').getByTestId('storming-card-auction')).toBeVisible()
  await card('winning-bid').getByRole('combobox').press('End')
  await expect(lane('auction').getByTestId('storming-card-winning-bid')).toBeVisible()
  await expect(card('winning-bid').getByRole('combobox')).toBeFocused()
  await expect(feedback('bid-authority')).toHaveAttribute('data-level', 'risk')
  await expect(feedback('bid-authority')).toContainText(/Winning bid/i)
  await expect(feedback('bid-authority')).toContainText(/race/i)
  await move('auction', 'auction')
  await expect(feedback('bid-authority')).toHaveAttribute('data-level', 'sound')
  await move('listing', 'listing')
  await expect(feedback('listing-cut')).toHaveAttribute('data-level', 'sound')
  await expect(feedback('listing-cut')).toContainText(/catalog outage/i)
  await move('listing', 'auction')
  await expect(feedback('listing-cut')).toHaveAttribute('data-level', 'sound')
  await expect(feedback('listing-cut')).toContainText(/separate (?:aggregate )?roots/i)
  await move('listing', 'listing')

  // Commands may enter elsewhere, but a committed outcome belongs to its writer.
  await move('bid-accepted', 'selling')
  await expect(feedback('event-ownership')).toHaveAttribute('data-level', 'risk')
  await expect(feedback('event-ownership')).toContainText(/committing owner/i)
  await move('bid-accepted', 'auction')
  await move('auction-closed', 'auction')
  await move('fee-recorded', 'selling')
  const feeRule = page.getByRole('combobox', { name: 'Fee posting rule' })
  const feeRelation = page.getByTestId('storm-relation-fee')
  const disputeRelation = page.getByTestId('storm-relation-dispute')
  await expect(feeRule).toHaveValue('deferred')
  await expect(feedback('closing-fee')).toHaveAttribute('data-level', 'sound')
  await expect(feeRelation).toHaveAttribute('data-from', 'auction')
  await expect(feeRelation).toHaveAttribute('data-to', 'selling')

  // Ch. 7 distinguishes the provider's OHS from the consuming model's choice.
  // Conforming to an agreed identifier and conforming to foreign fee semantics
  // have different consequences even with the same chosen pattern.
  const sharedRelationControls = (relation) => ({
    host: relation.getByRole('checkbox', { name: 'Publish an open host service', exact: true }),
    model: relation.getByRole('combobox', { name: 'Downstream model choice', exact: true }),
  })
  const fee = sharedRelationControls(feeRelation)
  const dispute = sharedRelationControls(disputeRelation)
  await fee.host.check()
  await expect(feedback('fee-ohs')).toHaveAttribute('data-level', 'review')
  await move('dispute-case', 'disputes')
  await expect(feedback('fee-ohs')).toHaveAttribute('data-level', 'sound')
  await move('dispute-opened', 'disputes')
  await expect(feedback('event-ownership')).toHaveAttribute('data-level', 'sound')
  await fee.model.selectOption('acl')
  await expect(fee.host).toBeChecked()
  await expect(fee.model).toHaveValue('acl')
  await expect(feedback('fee-map')).toHaveAttribute('data-level', 'sound')
  await fee.model.selectOption('conformist')
  await expect(feedback('fee-map')).toHaveAttribute('data-level', 'risk')
  await expect(feedback('fee-map')).toContainText(/no-sale closes/i)
  await dispute.model.selectOption('conformist')
  await expect(feedback('dispute-map')).toHaveAttribute('data-level', 'sound')
  await expect(feedback('dispute-map')).toContainText(/sale ID/i)
  await fee.model.selectOption('shared')
  await expect(feedback('fee-map')).toHaveAttribute('data-level', 'risk')
  await expect(feedback('fee-map')).toContainText(/coordinated release/i)
  await dispute.model.selectOption('shared')
  await expect(feedback('dispute-map')).toHaveAttribute('data-level', 'review')
  await expect(feedback('dispute-map')).toContainText(/both teams own/i)
  await fee.model.selectOption('acl')

  await feeRule.selectOption('before-confirmation')
  await expect(feeRelation).toHaveAttribute('data-from', 'selling')
  await expect(feeRelation).toHaveAttribute('data-to', 'auction')
  await expect(feedback('closing-fee')).toHaveAttribute('data-level', 'risk')
  await expect(feedback('closing-fee')).toContainText(/time out after posting/i)
  await expect(fee.host).not.toBeChecked()
  await expect(fee.model).toHaveValue('')
  await fee.model.selectOption('acl')
  await expect(feedback('fee-map')).toHaveAttribute('data-level', 'sound')
  await expect(feedback('fee-map')).toContainText(/confirmation stays pending/i)
  await expect(feedback('closing-fee')).toHaveAttribute('data-level', 'risk')
  await move('fee-recorded', 'auction')
  await expect(feedback('closing-fee')).toHaveAttribute('data-level', 'review')
  await move('fee-recorded', 'selling')
  await feeRule.selectOption('deferred')
  await expect(feeRelation).toHaveAttribute('data-from', 'auction')
  await expect(feeRelation).toHaveAttribute('data-to', 'selling')
  await expect(feedback('closing-fee')).toHaveAttribute('data-level', 'sound')
  await expect(fee.host).toBeChecked()
  await expect(fee.model).toHaveValue('acl')

  // Fig. 3-4's competitive choices are separate from Fig. 19-15's software boundaries.
  // Use the keyboard for the first classification rather than a programmatic select.
  await classify('auction').press('End')
  await expect(classify('auction')).toHaveValue('generic')
  await expect(classificationFinding('auction')).toHaveAttribute('data-level', 'review')
  await expect(lane('auction').getByTestId('storming-card-auction')).toBeVisible()
  await classify('auction').press('Home')
  await classify('auction').press('ArrowDown')
  await expect(classify('auction')).toHaveValue('core')
  await expect(classificationFinding('auction')).toHaveAttribute('data-level', 'sound')
  await expect(classificationFinding('auction')).toContainText(/source of differentiation/i)
  for (const [id, kind] of [
    ['seller', 'core'], ['listing', 'supporting'], ['membership', 'supporting'], ['disputes', 'generic'],
  ]) {
    await classify(id).selectOption(kind)
    await expect(classify(id)).toHaveValue(kind)
    await expect(classificationFinding(id)).toHaveAttribute('data-level', 'sound')
  }
  await page.reload()
  await expect(fee.host).toBeChecked()
  await expect(dispute.model).toHaveValue('shared')
  await expect(classify('auction')).toHaveValue('core')
  await expect(lane('auction').getByTestId('storming-card-winning-bid')).toBeVisible()
  await checkCitations(
    page, book, page.getByRole('button', { name: /^Open book page \d+$/ }),
    [2, 3, 6, 7, 19], [25, 35, 95, 96, 97, 100, 443, 444],
  )
  await expect(feedback('policy-ownership')).toHaveAttribute('data-level', 'sound')
  for (const id of [
    'place-bid', 'auction', 'winning-bid', 'bid-accepted', 'listing', 'member', 'auction-closed',
    'fee-recorded', 'open-dispute', 'dispute-case', 'dispute-opened',
  ]) {
    await move(id, 'auction')
  }
  await expect(feedback('bid-authority')).toHaveAttribute('data-level', 'sound')
  await expect(feedback('closing-fee')).toHaveAttribute('data-level', 'sound')
  await expect(feedback('policy-ownership')).toHaveAttribute('data-level', 'review')
  await expect(feedback('policy-ownership')).toContainText(/releas/i)

  const reset = page.getByRole('button', { name: 'Reset board', exact: true })
  await reset.click()
  await page.getByRole('button', { name: 'Cancel', exact: true }).press('Enter')
  await expect(reset).toBeFocused()
  await expect(lane('auction').getByTestId('storming-card-auction')).toBeVisible()
  await reset.click()
  await page.getByRole('button', { name: 'Reset sandbox', exact: true }).click()
  await expect(lane('unassigned').getByTestId('storming-card-auction')).toBeVisible()
  await expect(classify('auction')).toHaveValue('')
  await expect(feedback('policy-ownership')).toHaveAttribute('data-level', 'waiting')
  await checkWidth(page, 'Desktop storming board')
}

async function checkMobileChinese(page, url, book) {
  await navigate(page, url, theatreRoute)
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await page.locator('[data-scenario="aggregate"]').tap()
  const steps = page.locator('[data-stage]')
  await steps.nth(3).tap()
  const caseSelect = page.getByRole('main').getByRole('combobox')
  await caseSelect.selectOption('legacy-over-limit')
  await page.getByRole('button', { name: /^运行/ }).tap()
  const quantity = page.locator('[data-outcome="current"] [data-metric="quantity"] dd')
  await expect(quantity).toHaveText('4')
  await expect(page.locator('[data-outcome="current"] [data-metric="decision"] dd')).toHaveText('已拒绝')
  await checkCitations(
    page, book, page.getByRole('main').getByRole('button', { name: /^打开原书第\s*\d+\s*页$/ }),
    19, [451], true,
  )
  await checkWidth(page, 'Chinese mobile refactoring theatre')

  await navigate(page, url, stormingRoute)
  await expect(page.getByTestId('storming-board')).toBeVisible()
  const auction = page.getByTestId('storming-card-auction')
  const winner = page.getByTestId('storming-card-winning-bid')
  await expect(auction.getByRole('combobox')).toHaveAccessibleName(/^移动/)
  await auction.getByRole('combobox').selectOption('listing')
  await winner.getByRole('combobox').selectOption('auction')
  const authority = page.getByTestId('storm-feedback-bid-authority')
  await expect(authority).toHaveAttribute('data-level', 'risk')
  await expect(authority).toContainText(/[\u3400-\u9fff]/)
  await winner.getByRole('combobox').selectOption('listing')
  await expect(authority).toHaveAttribute('data-level', 'sound')
  await touchDrag(page, auction.locator('.storm-card-heading'), page.getByTestId('storming-lane-disputes').getByRole('heading'))
  await expect(page.getByTestId('storming-lane-disputes').getByTestId('storming-card-auction')).toBeVisible()
  await expect(authority).toHaveAttribute('data-level', 'risk')
  await auction.getByRole('combobox').selectOption('listing')
  await expect(authority).toHaveAttribute('data-level', 'sound')
  await checkWidth(page, 'Chinese mobile storming board')
}

async function touchDrag(page, grip, target) {
  await grip.scrollIntoViewIfNeeded()
  await target.scrollIntoViewIfNeeded()
  const points = []
  for (const locator of [grip, target]) {
    const bounds = await locator.boundingBox()
    assert.ok(bounds, 'A mobile drag endpoint has no bounds')
    points.push({ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 })
  }
  const [from, to] = points
  const session = await page.context().newCDPSession(page)
  try {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }],
    })
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] })
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } finally {
    await session.detach()
  }
}

async function runInContext(browser, url, options, run) {
  const context = await browser.newContext({
    offline: new URL(url).protocol === 'file:',
    reducedMotion: 'reduce',
    ...options,
  })
  const problems = []
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror', (error) => problems.push(error.message))
  if (new URL(url).protocol === 'file:') {
    context.on('request', (request) => {
      if (/^(https?|wss?):/.test(request.url())) problems.push(request.url())
    })
    page.on('websocket', (socket) => problems.push(socket.url()))
  }
  try {
    await run(page)
    assert.deepEqual(problems, [], 'Workbench exceptions or external requests')
  } finally {
    await context.close()
  }
}

export async function verifyWorkbench(browser, url, book) {
  await runInContext(browser, url, {
    locale: 'en-US',
    viewport: { width: 1360, height: 920 },
  }, async (page) => {
    await checkEntryPoints(page, url)
    await checkTheatre(page, url, book)
    await checkStorming(page, url, book)
  })
  await runInContext(browser, url, {
    locale: 'zh-CN',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  }, (page) => checkMobileChinese(page, url, book))
  console.log('Workbench entry points, all adjacent refactoring diffs, contrasted cases, storming moves and map decisions, book citations, and Chinese mobile controls passed.')
}
