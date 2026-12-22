import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApplicationTask } from '../src/shared/domain'

type MessageListener = (raw: unknown, sender: { url?: string }, respond: (response: unknown) => void) => boolean | void

function readyTask(overrides: Partial<ApplicationTask> = {}): ApplicationTask {
  return {
    id: 'qa-004-task', tabId: 41, url: 'http://127.0.0.1:57580/application', company: 'Synthetic Fixture', title: 'QA role',
    ats: 'Unknown/custom', engine: 'Universal browser automation', state: 'ready_for_review', fields: [],
    createdAt: '2026-12-22T00:00:00.000Z', updatedAt: '2026-12-22T00:00:00.000Z', reviewRevision: 7, ...overrides,
  }
}

describe('service-worker application approval safety', () => {
  let queue: ApplicationTask[]
  let listener: MessageListener
  let tabUrl: string
  let sendMessage: ReturnType<typeof vi.fn>
  let getTab: ReturnType<typeof vi.fn>

  async function installWorker(initialQueue: ApplicationTask[] = [readyTask()]) {
    vi.resetModules()
    queue = structuredClone(initialQueue)
    tabUrl = queue.find(item => item.id === 'qa-004-task')?.url ?? queue[0]?.url ?? readyTask().url
    sendMessage = vi.fn(async (_tabId: number, message: { type: string }) => message.type === 'SUBMIT_APPROVED'
      ? { ok: true, data: { started: true } }
      : { ok: true, data: { title: 'Thank you for applying', jobDescription: '' } })
    getTab = vi.fn(async (tabId: number) => ({ id: tabId, url: tabUrl }))
    const chromeMock = {
      runtime: {
        id: 'qa004extensionid',
        onInstalled: { addListener() {} },
        onMessage: { addListener(callback: MessageListener) { listener = callback } },
      },
      sidePanel: { setPanelBehavior: vi.fn(async () => undefined) },
      tabs: { get: getTab, sendMessage, onRemoved: { addListener() {} } },
      storage: { local: {
        async get(key: string) { return { [key]: key === 'applicationQueue' ? structuredClone(queue) : undefined } },
        async set(values: Record<string, unknown>) {
          if (Array.isArray(values.applicationQueue)) queue = structuredClone(values.applicationQueue) as ApplicationTask[]
        },
      } },
    }
    vi.stubGlobal('chrome', chromeMock)
    await import('../src/background/service-worker')
    await Promise.resolve()
  }

  function approve(overrides: Record<string, unknown> = {}, senderUrl = 'chrome-extension://qa004extensionid/index.html') {
    let listenerResponse!: (response: unknown) => void
    const response = new Promise<unknown>(resolve => { listenerResponse = resolve })
    const acceptedAsyncResponse = listener({ type: 'APPROVE_AND_SUBMIT', taskId: 'qa-004-task', tabId: 41, reviewRevision: 7, ...overrides }, { url: senderUrl }, listenerResponse)
    expect(acceptedAsyncResponse).toBe(true)
    return response
  }

  function cancel(senderUrl = 'chrome-extension://qa004extensionid/index.html') {
    let listenerResponse!: (response: unknown) => void
    const response = new Promise<unknown>(resolve => { listenerResponse = resolve })
    const acceptedAsyncResponse = listener({ type: 'CANCEL_APPLICATION_TASK', taskId: 'qa-004-task' }, { url: senderUrl }, listenerResponse)
    expect(acceptedAsyncResponse).toBe(true)
    return response
  }

  beforeEach(async () => {
    vi.useFakeTimers()
    await installWorker()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('dispatches only once when duplicate approval messages arrive concurrently', async () => {
    const first = approve()
    const duplicate = await approve()
    expect(duplicate).toMatchObject({ ok: false, error: expect.stringContaining('already being processed') })

    await vi.runAllTimersAsync()
    expect(await first).toMatchObject({ ok: true, task: { state: 'confirmation_observed', reviewRevision: 7 } })
    const submitCalls = sendMessage.mock.calls.filter(([, message]) => message.type === 'SUBMIT_APPROVED')
    expect(submitCalls).toHaveLength(1)
    expect(submitCalls[0][1]).toMatchObject({ expectedUrl: readyTask().url })
    expect(queue[0]).toMatchObject({ state: 'confirmation_observed', approvedRevision: 7 })
  })

  it('preserves prior task history and outcome when recording an approved task result', async () => {
    const prior = readyTask({ id: 'qa-004-prior', tabId: 40, state: 'submission_uncertain', outcome: 'Earlier result requires manual check.' })
    await installWorker([prior, readyTask()])
    const request = approve()
    await vi.runAllTimersAsync()
    await request
    expect(queue).toHaveLength(2)
    expect(queue[0]).toMatchObject({ id: 'qa-004-prior', state: 'submission_uncertain', outcome: 'Earlier result requires manual check.' })
    expect(queue[1]).toMatchObject({ id: 'qa-004-task', state: 'confirmation_observed' })
  })

  it('rejects approval after cancellation without reading or messaging the tab', async () => {
    await installWorker([readyTask({ state: 'cancelled' })])
    const response = await approve()
    expect(response).toMatchObject({ ok: false, error: expect.stringContaining('stale') })
    expect(getTab).not.toHaveBeenCalled()
    expect(sendMessage).not.toHaveBeenCalled()
    expect(queue[0].state).toBe('cancelled')
  })

  it('serializes cancellation before approval so a cancelled task cannot dispatch', async () => {
    const cancelling = cancel()
    expect(await approve()).toMatchObject({ ok: false, error: expect.stringContaining('already being processed') })
    expect(await cancelling).toMatchObject({ ok: true, task: { state: 'cancelled' } })
    expect(queue[0].state).toBe('cancelled')
    expect(getTab).not.toHaveBeenCalled()
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it('does not cancel over an approval already in flight', async () => {
    const submitting = approve()
    expect(await cancel()).toMatchObject({ ok: false, error: expect.stringMatching(/already processing|already being processed/) })
    await vi.runAllTimersAsync()
    expect(await submitting).toMatchObject({ ok: true, task: { state: 'confirmation_observed' } })
    expect(sendMessage.mock.calls.filter(([, message]) => message.type === 'SUBMIT_APPROVED')).toHaveLength(1)
    expect(queue[0].state).toBe('confirmation_observed')
  })

  it('rejects an approval after the reviewed tab URL changes', async () => {
    tabUrl = `${readyTask().url}?step=2`
    const response = await approve()
    expect(response).toMatchObject({ ok: false, error: expect.stringContaining('navigated after review') })
    expect(sendMessage).not.toHaveBeenCalled()
    expect(queue[0]).toMatchObject({ state: 'ready_for_review', reviewRevision: 7 })
  })

  it('rejects stale revisions and requests not sent by the extension UI', async () => {
    expect(await approve({ reviewRevision: 6 })).toMatchObject({ ok: false, error: expect.stringContaining('stale') })
    expect(await approve({}, 'http://127.0.0.1:57580/application')).toMatchObject({ ok: false, error: expect.stringContaining('extension review screen') })
    expect(getTab).not.toHaveBeenCalled()
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it('invalidates approval and advances the review revision after a rejected form preflight', async () => {
    sendMessage.mockImplementationOnce(async () => ({ ok: true, data: { started: false, reason: 'A reviewed radio selection changed.' } }))
    expect(await approve()).toMatchObject({ ok: true, task: { state: 'needs_user', reviewRevision: 8, approvedRevision: undefined } })
    expect(queue[0]).toMatchObject({ state: 'needs_user', reviewRevision: 8, approvedRevision: undefined })
    expect(sendMessage).toHaveBeenCalledTimes(1)
  })

  it('records an uncertain outcome after a lost response and rejects a later retry', async () => {
    sendMessage.mockRejectedValueOnce(new Error('Connection closed after request dispatch.'))
    expect(await approve()).toMatchObject({ ok: true, task: { state: 'submission_uncertain' } })
    expect(queue[0]).toMatchObject({ state: 'submission_uncertain', outcome: expect.stringContaining('may have reached the page') })

    await Promise.resolve()
    await Promise.resolve()
    expect(await approve()).toMatchObject({ ok: false, error: expect.stringMatching(/stale|already being processed/) })
    expect(sendMessage.mock.calls.filter(([, message]) => message.type === 'SUBMIT_APPROVED')).toHaveLength(1)
  })

  it.each([
    ['explicit endpoint rejection', { title: 'Submission response not confirmed', jobDescription: 'The local endpoint returned HTTP 422.' }],
    ['server error', { title: 'Submission response not confirmed', jobDescription: 'The local endpoint returned HTTP 500.' }],
    ['response still delayed at the 2.5 second check', { title: 'Software Engineering Intern | QA Fixture', jobDescription: 'Local synthetic application fixture.' }],
    ['connection termination after request receipt', { title: 'Submission response uncertain', jobDescription: 'The local connection ended after the request was received.' }],
  ])('does not treat %s as confirmation or automatically retry', async (_scenario, scanResult) => {
    sendMessage.mockImplementation(async (_tabId: number, message: { type: string }) => message.type === 'SUBMIT_APPROVED'
      ? { ok: true, data: { started: true } }
      : { ok: true, data: scanResult })
    const response = approve()
    await vi.runAllTimersAsync()
    expect(await response).toMatchObject({ ok: true, task: { state: 'submission_uncertain' } })
    expect(queue[0].outcome).toMatch(/Confirmation was not observed/)
    expect(sendMessage.mock.calls.filter(([, message]) => message.type === 'SUBMIT_APPROVED')).toHaveLength(1)
  })

  it('recovers a persisted submitting task to uncertain without dispatching on worker startup', async () => {
    await installWorker([readyTask({ state: 'submitting', approvedRevision: 7 })])
    for (let step = 0; step < 6; step += 1) await Promise.resolve()
    expect(queue[0]).toMatchObject({ state: 'submission_uncertain', approvedRevision: 7, outcome: expect.stringContaining('Check the website') })
    expect(sendMessage).not.toHaveBeenCalled()
  })
})
