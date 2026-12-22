import { chromium } from 'playwright'
import { randomUUID } from 'node:crypto'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const extensionPath = resolve('dist')
const executablePath = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1260', 'chrome-win64', 'chrome.exe')
const profilePath = join(tmpdir(), `it-apply-qa-001-${randomUUID()}`)
const evidencePath = resolve('qa/reports/screenshots/qa-001-fixed.png')
const errors = []
const context = await chromium.launchPersistentContext(profilePath, {
  executablePath,
  headless: false,
  args: ['--headless=new', `--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
})

try {
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 20000 })
  const extensionId = new URL(worker.url()).host
  const page = await context.newPage()
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await page.goto(`chrome-extension://${extensionId}/index.html`)

  const readyTask = {
    id: 'qa-001-ready', tabId: 1, url: 'http://127.0.0.1:8765/application', company: 'QA Fixture', title: 'Ready review task',
    ats: 'Unknown/custom', engine: 'Universal browser automation', state: 'ready_for_review', fields: [],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), reviewRevision: 1,
  }
  await page.evaluate(task => chrome.storage.local.set({ applicationQueue: [task] }), readyTask)
  await page.getByRole('button', { name: /Queue/ }).click()
  const readyRow = page.locator('.queue-item').filter({ hasText: 'Ready review task' })
  await readyRow.waitFor()
  if ((await readyRow.locator('p').innerText()).includes('ready for review') === false) throw new Error('Ready-for-review status was not shown in the queue.')
  if (await readyRow.getByRole('button', { name: 'Pause' }).count() !== 0) throw new Error('Pause was shown for a ready-for-review task.')
  if (await readyRow.getByRole('button', { name: 'Resume' }).count() !== 0) throw new Error('Resume was shown for a ready-for-review task.')
  if (await readyRow.getByRole('button', { name: 'Cancel' }).count() !== 1) throw new Error('Cancel was not preserved for a ready-for-review task.')
  await page.screenshot({ path: resolve('qa/reports/screenshots/qa-001-ready-no-pause.png'), fullPage: true })

  const mappingTask = { ...readyTask, id: 'qa-001-mapping', title: 'Preparation task', state: 'mapping' }
  await page.evaluate(task => chrome.storage.local.set({ applicationQueue: [task] }), mappingTask)
  const row = page.locator('.queue-item').filter({ hasText: 'Preparation task' })
  await row.waitFor()
  if (await row.getByRole('button', { name: 'Pause' }).count() !== 1) throw new Error('Pause was not shown for a pausable preparation task.')
  await row.getByRole('button', { name: 'Pause' }).click()
  await page.waitForFunction(async () => (await chrome.storage.local.get('applicationQueue')).applicationQueue?.[0]?.state === 'paused')
  await row.locator('p').filter({ hasText: /paused/ }).waitFor()
  if (await row.getByRole('button', { name: 'Resume' }).count() !== 1) throw new Error('Resume was not shown after pausing.')
  if (await row.getByRole('button', { name: /Submit/ }).count() !== 0) throw new Error('A submission action was shown while the task was paused.')

  await page.screenshot({ path: evidencePath, fullPage: true })
  await page.reload()
  await page.getByRole('button', { name: /Queue/ }).click()
  const recoveredRow = page.locator('.queue-item').filter({ hasText: 'Preparation task' })
  await recoveredRow.waitFor()
  if (!(await recoveredRow.locator('p').innerText()).includes('paused')) throw new Error('Paused status did not persist after extension UI reload.')
  if (await recoveredRow.getByRole('button', { name: 'Resume' }).count() !== 1) throw new Error('Resume control was missing after reload.')
  if (await recoveredRow.getByRole('button', { name: /Submit/ }).count() !== 0) throw new Error('A submission action appeared after reload while paused.')

  await recoveredRow.getByRole('button', { name: 'Resume' }).click()
  await page.waitForFunction(async () => (await chrome.storage.local.get('applicationQueue')).applicationQueue?.[0]?.state === 'mapping')
  await recoveredRow.locator('p').filter({ hasText: /mapping/ }).waitFor()
  if (errors.length) throw new Error(`Browser console/page errors: ${errors.join(' | ')}`)
  console.log(JSON.stringify({
    result: 'PASS',
    browserVersion: context.browser()?.version(),
    extensionId,
    checks: [
      'Ready-for-review task has no Pause control and retains Cancel.',
      'Mapping task can be paused; displayed and persisted state becomes paused.',
      'Paused task exposes Resume and no submission action.',
      'Paused state survives extension UI reload.',
      'Resume returns the task to mapping and persists that state.',
      'No browser console or page errors occurred.',
    ],
    screenshot: evidencePath,
  }, null, 2))
} finally {
  await context.close()
}
