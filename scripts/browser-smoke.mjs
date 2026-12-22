import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname } from 'node:path'
import { tmpdir } from 'node:os'

const extensionPath = resolve('dist')
const fixture = await readFile(resolve('tests/fixtures/application.html'))
const captchaFixture = Buffer.from('<form id="application_form"><input required value="Test"><div id="captcha">challenge</div><button type="submit">Submit</button></form>')
const server = createServer(async (request, response) => {
  if (request.url?.startsWith('/captcha')) { response.writeHead(200, { 'content-type': 'text/html' }); response.end(captchaFixture); return }
  if (request.url?.startsWith('/application')) { response.writeHead(200, { 'content-type': 'text/html' }); response.end(fixture); return }
  const file = request.url === '/' ? 'index.html' : decodeURIComponent(request.url?.split('?')[0].slice(1) ?? 'index.html')
  if (!file.split('/').every(part => part !== '..')) { response.writeHead(400); response.end(); return }
  try { const body = await readFile(resolve(extensionPath, file)); const mime = extname(file) === '.js' ? 'text/javascript' : extname(file) === '.css' ? 'text/css' : 'text/html'; response.writeHead(200, { 'content-type': mime }); response.end(body) }
  catch { response.writeHead(404); response.end('Not found') }
})
async function installContentBridge(page) {
  await page.addInitScript(() => {
    let handler
    Object.defineProperty(window, 'chrome', { value: { runtime: { onMessage: { addListener(callback) { handler = callback } } } } })
    Object.defineProperty(window, '__formEvents', { value: [] })
    window.chrome.runtime.sendMessage = message => { window.__formEvents.push(message); return Promise.resolve({ ok: true }) }
    Object.defineProperty(window, '__sendContentMessage', { value: request => new Promise(resolveReply => handler(request, {}, resolveReply)) })
  })
}
await new Promise((resolveListen, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolveListen) })
const address = server.address(); if (!address || typeof address === 'string') throw new Error('Fixture server failed.')
const context = await chromium.launchPersistentContext(resolve(tmpdir(), 'it-apply-browser-smoke'), { headless: true, args: ['--no-sandbox'] })
try {
  const ui = await context.newPage()
  const uiErrors = []
  ui.on('pageerror', error => uiErrors.push(error.message))
  ui.on('console', message => { if (message.type() === 'error') uiErrors.push(message.text()) })
  await ui.addInitScript(() => {
    const storage = {}
    const listeners = new Set()
    const tabListeners = { activated: new Set(), updated: new Set(), removed: new Set(), focus: new Set() }
    let activeTab = { id: 1, windowId: 1, url: location.origin + '/application', title: 'Fixture application' }
    const event = listeners => ({ addListener(listener) { listeners.add(listener) }, removeListener(listener) { listeners.delete(listener) } })
    Object.defineProperty(window, 'chrome', { configurable: true, value: {
      storage: { local: { async get(key) { return key in storage ? { [key]: storage[key] } : {} }, async set(values) { Object.assign(storage, values); listeners.forEach(listener => listener(Object.fromEntries(Object.keys(values).map(key => [key, { newValue: values[key] }])))) }, async remove(keys) { for (const key of keys) delete storage[key] } }, onChanged: { addListener(listener) { listeners.add(listener) }, removeListener(listener) { listeners.delete(listener) } } },
      tabs: { async query() { return [activeTab] }, onActivated: event(tabListeners.activated), onUpdated: event(tabListeners.updated), onRemoved: event(tabListeners.removed) },
      windows: { onFocusChanged: event(tabListeners.focus) },
      runtime: { id: 'smoke-test', onMessage: { addListener() {}, removeListener() {} }, async sendMessage() { return { ok: false } } },
      permissions: { async request() { return true } }, scripting: { async executeScript() {} }, sidePanel: { async open() {} },
    } })
    Object.defineProperty(window, '__changeActiveTab', { value(tab, eventName = 'activated') { activeTab = tab; tabListeners[eventName].forEach(listener => listener(tab.id ?? -1, { url: tab.url }, tab)) } })
  })
  await ui.goto(`http://127.0.0.1:${address.port}/index.html`)
  const scannedTask = {
    id: 'qa-002-scanned', tabId: 1, url: `http://127.0.0.1:${address.port}/application`, company: 'Fixture Company', title: 'Scanned fixture role',
    ats: 'Unknown/custom', engine: 'Universal browser automation', state: 'mapping', fields: [{ id: 'field-review', elementRef: 'field-review', label: 'Project', normalizedLabel: 'project', fieldType: 'text', required: true, value: 'Existing project', source: 'universal', confidence: 0.94, status: 'detected' }], createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', reviewRevision: 1,
  }
  await ui.evaluate(task => chrome.storage.local.set({ applicationQueue: [task] }), scannedTask)
  await ui.locator('.task-panel').filter({ hasText: 'Scanned fixture role' }).waitFor()
  const queueBeforeNavigation = await ui.evaluate(async () => (await chrome.storage.local.get('applicationQueue')).applicationQueue)

  await ui.evaluate(port => window.__changeActiveTab({ id: 2, windowId: 1, url: `http://127.0.0.1:${port}/second-application`, title: 'Second application' }), address.port)
  await ui.getByRole('heading', { name: 'Second application' }).waitFor()
  if (await ui.getByRole('heading', { name: 'Fixture Company' }).count()) throw new Error('Previous tab task appeared on a different active tab.')

  await ui.evaluate(() => window.__changeActiveTab({ id: 1, windowId: 1, url: 'edge://settings', title: 'Edge settings' }, 'updated'))
  await ui.getByRole('heading', { name: 'Edge settings' }).waitFor()
  if (await ui.getByRole('heading', { name: 'Fixture Company' }).count()) throw new Error('Previous scan summary remained visible after inaccessible URL navigation.')
  await ui.screenshot({ path: resolve('qa/reports/screenshots/qa-002-stale-tab-cleared.png'), fullPage: true })

  await ui.evaluate(port => window.__changeActiveTab({ id: 1, windowId: 1, url: `http://127.0.0.1:${port}/application?step=2`, title: 'Fixture application · Step 2' }, 'updated'), address.port)
  await ui.getByRole('heading', { name: 'Fixture application · Step 2' }).waitFor()
  if (await ui.getByRole('heading', { name: 'Fixture Company' }).count()) throw new Error('Previous scan summary remained visible after SPA URL navigation.')

  await ui.evaluate(port => window.__changeActiveTab({ id: 1, windowId: 1, url: `http://127.0.0.1:${port}/application`, title: 'Fixture application' }, 'updated'), address.port)
  await ui.locator('.task-panel').filter({ hasText: 'Scanned fixture role' }).waitFor()
  const queueAfterNavigation = await ui.evaluate(async () => (await chrome.storage.local.get('applicationQueue')).applicationQueue)
  if (JSON.stringify(queueAfterNavigation) !== JSON.stringify(queueBeforeNavigation)) throw new Error('Tab changes modified or duplicated queue records.')
  await ui.evaluate(task => chrome.storage.local.set({ applicationQueue: [{ ...task, state: 'submission_uncertain', approvedRevision: task.reviewRevision, submissionAttemptId: 'qa004-uncertain-attempt' }] }), scannedTask)
  const recoveryButton = ui.getByRole('button', { name: 'I verified it was not submitted' })
  await recoveryButton.waitFor({ state: 'visible' })
  await ui.getByRole('button', { name: 'Scan application' }).click()
  if (!await ui.getByRole('status').getByText(/previous submission has an uncertain outcome/i).isVisible()) throw new Error('A new scan was not blocked while an earlier submission was uncertain.')
  const uncertainQueue = await ui.evaluate(async () => (await chrome.storage.local.get('applicationQueue')).applicationQueue)
  if (uncertainQueue.length !== 1 || uncertainQueue[0].state !== 'submission_uncertain') throw new Error('Uncertain submission recovery changed queue state without an explicit decision.')
  await ui.evaluate(task => chrome.storage.local.set({ applicationQueue: [task] }), scannedTask)
  await ui.locator('.task-panel').filter({ hasText: 'Scanned fixture role' }).waitFor()
  const reviewInput = ui.locator(`#${scannedTask.id}-field-review`)
  if (await reviewInput.inputValue() !== 'Existing project') throw new Error('Review input hid an existing detected page value.')
  if (!await ui.getByText('Actual page value: Existing project').isVisible()) throw new Error('Review did not distinguish the actual page value.')
  await reviewInput.fill('Proposed project')
  await ui.waitForFunction(async () => {
    const task = (await chrome.storage.local.get('applicationQueue')).applicationQueue?.[0]
    return task?.fields?.[0]?.mappedValue === 'Proposed project' && task?.reviewRevision === 2 && task?.approvedRevision === undefined
  })
  if (!await ui.getByText('Proposed value: Proposed project · not yet confirmed in page').isVisible()) throw new Error('Review presented an edited proposal as already applied.')
  if (uiErrors.length) throw new Error(`Current-tab UI browser errors: ${uiErrors.join(' | ')}`)
  console.log('Current-tab regression passed: tab switch, inaccessible/unsupported navigation, SPA URL change, return to scanned page, queue unchanged.')

  await ui.getByRole('button', { name: 'Profile' }).click()
  if (!await ui.getByRole('heading', { name: 'Candidate profile' }).isVisible()) throw new Error('Extension UI failed to render.')

  const page = await context.newPage()
  await installContentBridge(page)
  await page.goto(`http://127.0.0.1:${address.port}/application`)
  await page.addScriptTag({ path: resolve(extensionPath, 'content.js') })
  const scan = await page.evaluate(() => window.__sendContentMessage({ type: 'SCAN' }))
  if (!scan.ok || scan.data.fields.length !== 4 || scan.data.ats !== 'Unknown/custom' || scan.data.jobDescription.includes('Email address')) throw new Error(`Unexpected field detection or unminimized job context at ${page.url()}: ${JSON.stringify(scan)}`)
  const firstName = scan.data.fields.find(field => field.label === 'First name')
  const email = scan.data.fields.find(field => field.label === 'Email address')
  const why = scan.data.fields.find(field => field.label.includes('interested'))
  const fill = await page.evaluate(values => window.__sendContentMessage({ type: 'FILL', values }), [
    { elementRef: firstName.elementRef, value: 'Ada Lovelace' }, { elementRef: email.elementRef, value: 'ada@example.com' }, { elementRef: why.elementRef, value: 'This role aligns with my verified experience.' },
  ])
  const validation = await page.evaluate(() => window.__sendContentMessage({ type: 'VALIDATE' }))
  if (!fill.ok || fill.data.filled.length !== 3 || validation.data.valid) throw new Error('Content script fill/validation failed to expose the missing resume.')
  await page.locator('#resume').setInputFiles({ name: 'resume.pdf', mimeType: 'application/pdf', buffer: Buffer.from('mock') })
  const ready = await page.evaluate(() => window.__sendContentMessage({ type: 'VALIDATE' }))
  if (!ready.data.valid) throw new Error('Application did not validate after explicit file selection.')
  const submitResult = await page.evaluate(async () => { document.querySelector('form').addEventListener('submit', event => event.preventDefault(), { once: true }); const scan = await window.__sendContentMessage({ type: 'SCAN' }); const fields = scan.data.fields.map(field => ({ elementRef: field.elementRef, value: field.value, checked: field.checked, optionValue: field.optionValue })); return window.__sendContentMessage({ type: 'SUBMIT_APPROVED', expectedFields: fields, expectedUrl: location.href, taskId: 'browser-smoke-task', submissionAttemptId: 'browser-smoke-attempt', reviewRevision: 1 }) })
  if (!submitResult.ok || !submitResult.data.started || submitResult.data.confirmationPresentAtStart) throw new Error('Approved submit flow did not initiate from a page without a pre-existing confirmation phrase.')
  await page.locator('body').evaluate(body => { const confirmation = document.createElement('h1'); confirmation.textContent = 'Thank you for applying'; body.append(confirmation) })
  await page.waitForFunction(() => window.__formEvents.some(message => message.type === 'SUBMISSION_CONFIRMED' && message.taskId === 'browser-smoke-task' && message.submissionAttemptId === 'browser-smoke-attempt' && message.reviewRevision === 1))
  await page.locator('#application_form').evaluate(form => { const input = document.createElement('input'); input.name = 'dynamic_question'; form.append(input) })
  await page.waitForFunction(() => window.__formEvents.some(message => message.type === 'APPLICATION_FORM_CHANGED'))

  await page.goto(`http://127.0.0.1:${address.port}/captcha`)
  await page.addScriptTag({ path: resolve(extensionPath, 'content.js') })
  const captcha = await page.evaluate(() => window.__sendContentMessage({ type: 'SUBMIT_APPROVED', expectedFields: [], expectedUrl: location.href, taskId: 'browser-smoke-captcha-task', submissionAttemptId: 'browser-smoke-captcha-attempt', reviewRevision: 1 }))
  if (captcha.data.started || !captcha.data.reason.includes('CAPTCHA')) throw new Error('CAPTCHA page did not stop safely.')
  const greenhouse = await context.newPage()
  await installContentBridge(greenhouse)
  await greenhouse.route('https://boards.greenhouse.io/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: fixture }))
  await greenhouse.goto('https://boards.greenhouse.io/example/jobs/123')
  await greenhouse.addScriptTag({ path: resolve(extensionPath, 'content.js') })
  const greenhouseScan = await greenhouse.evaluate(() => window.__sendContentMessage({ type: 'SCAN' }))
  if (greenhouseScan.data.ats !== 'Greenhouse' || greenhouseScan.data.fields.some(field => field.source !== 'ats_adapter')) throw new Error('Greenhouse adapter failed to emit canonical fields.')
  console.log('Browser smoke passed: extension UI, late submission-confirmation message, uncertain-task scan block, universal/Greenhouse field extraction, fill, validation, explicit submission gate, and CAPTCHA stop.')
} finally { await context.close(); await new Promise(resolveClose => server.close(resolveClose)) }
