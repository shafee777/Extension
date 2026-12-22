import { chromium } from 'playwright'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'

const extensionPath = resolve('dist')
const executablePath = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1260', 'chrome-win64', 'chrome.exe')
const context = await chromium.launchPersistentContext(join(tmpdir(), 'it-apply-extension-smoke'), { executablePath, headless: false, args: ['--headless=new', `--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`] })
try {
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 20000 })
  const extensionId = new URL(worker.url()).host
  const page = await context.newPage()
  await page.goto(`chrome-extension://${extensionId}/index.html`)
  await page.getByRole('button', { name: 'Profile' }).click()
  if (!await page.getByRole('heading', { name: 'Candidate profile' }).isVisible()) throw new Error('Installed extension UI did not load.')
  console.log('Installed-extension smoke passed: MV3 service worker started and extension UI loaded in Chromium.')
} finally { await context.close() }
