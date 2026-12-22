import { describe, expect, it } from 'vitest'
import { taskForCurrentTab } from '../src/ui/current-tab'
import type { ApplicationTask } from '../src/shared/domain'

function task(id: string, tabId: number, url: string): ApplicationTask {
  return {
    id, tabId, url, company: `Company ${id}`, title: `Role ${id}`, ats: 'Unknown/custom', engine: 'Universal browser automation',
    state: 'mapping', fields: [], createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', reviewRevision: 1,
  }
}

describe('Current Tab task association', () => {
  it('clears scan details after a successful scan navigates to an inaccessible URL', () => {
    const scanned = task('fixture', 10, 'http://127.0.0.1:8765/application.html')
    expect(taskForCurrentTab([scanned], { id: 10, url: scanned.url })).toBe(scanned)
    expect(taskForCurrentTab([scanned], { id: 10, url: 'edge://settings' })).toBeUndefined()
  })

  it('shows only the task belonging to the active tab when switching between tabs', () => {
    const first = task('first', 10, 'http://127.0.0.1:8765/application.html')
    const second = task('second', 11, 'http://127.0.0.1:8765/other-application.html')
    expect(taskForCurrentTab([first, second], { id: 11, url: second.url })).toBe(second)
    expect(taskForCurrentTab([first, second], { id: 10, url: first.url })).toBe(first)
  })

  it('clears the old result for an unsupported URL even when the tab id is unchanged', () => {
    const scanned = task('fixture', 10, 'http://127.0.0.1:8765/application.html')
    expect(taskForCurrentTab([scanned], { id: 10, url: 'https://example.test/not-an-application' })).toBeUndefined()
  })

  it('restores the existing task when returning to the exact previously scanned page', () => {
    const scanned = task('fixture', 10, 'http://127.0.0.1:8765/application.html')
    const queue = [scanned]
    expect(taskForCurrentTab(queue, { id: 10, url: 'edge://settings' })).toBeUndefined()
    expect(taskForCurrentTab(queue, { id: 10, url: scanned.url })).toBe(scanned)
    expect(queue).toEqual([scanned])
  })

  it('does not change queue records when the active page changes', () => {
    const first = task('first', 10, 'http://127.0.0.1:8765/application.html')
    const second = task('second', 11, 'http://127.0.0.1:8765/other-application.html')
    const queue = [first, second]
    for (const current of [
      { id: 10, url: 'edge://settings' },
      { id: 11, url: second.url },
      { id: 10, url: first.url },
    ]) taskForCurrentTab(queue, current)
    expect(queue).toEqual([first, second])
  })

  it('hides task details after an SPA URL change and restores them on return', () => {
    const scanned = task('fixture', 10, 'http://127.0.0.1:8765/application.html')
    expect(taskForCurrentTab([scanned], { id: 10, url: 'http://127.0.0.1:8765/application.html?step=2' })).toBeUndefined()
    expect(taskForCurrentTab([scanned], { id: 10, url: scanned.url })).toBe(scanned)
  })
})
