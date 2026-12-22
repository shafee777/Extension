import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApplicationTask } from '../src/shared/domain'

type MessageListener = (raw: unknown, sender: { url?: string; tab?: { id?: number }; frameId?: number }, respond: (response: unknown) => void) => boolean | void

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

  async function waitForAttempt(taskId = 'qa-004-task'): Promise<string> {
    for (let step = 0; step < 12; step += 1) {
      const attemptId = queue.find(task => task.id === taskId)?.submissionAttemptId
      if (attemptId) return attemptId
      await Promise.resolve()
    }
    throw new Error('Approval did not persist a submission attempt.')
  }

  function confirmAttempt(taskId: string, tabId: number, expectedUrl: string, submissionAttemptId: string, reviewRevision = 7) {
    listener({ type: 'SUBMISSION_CONFIRMED', taskId, tabId, expectedUrl, submissionAttemptId, reviewRevision }, { url: expectedUrl, tab: { id: tabId }, frameId: 0 }, () => undefined)
  }

  function resolveUncertain(overrides: Record<string, unknown> = {}, senderUrl = 'chrome-extension://qa004extensionid/index.html') {
    let listenerResponse!: (response: unknown) => void
    const response = new Promise<unknown>(resolve => { listenerResponse = resolve })
    const acceptedAsyncResponse = listener({ type: 'CONFIRM_UNCERTAIN_NOT_SUBMITTED', taskId: 'qa-004-task', tabId: 41, submissionAttemptId: 'uncertain-attempt', reviewRevision: 7, ...overrides }, { url: senderUrl }, listenerResponse)
    expect(acceptedAsyncResponse).toBe(true)
    return response
  }

  async function flushWorkerMessages() { for (let step = 0; step < 12; step += 1) await Promise.resolve() }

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
    expect(queue[0].submissionAttemptId).toEqual(expect.any(String))
    expect(submitCalls[0][1]).toMatchObject({ taskId: 'qa-004-task', submissionAttemptId: queue[0].submissionAttemptId, reviewRevision: 7 })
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

  it('preserves a content-script rejection message when preflight cannot start', async () => {
    sendMessage.mockImplementationOnce(async () => ({ ok: false, error: 'Invalid page operation.' }))
    expect(await approve()).toMatchObject({ ok: true, task: { state: 'needs_user', reviewRevision: 8, approvedRevision: undefined, outcome: expect.stringContaining('Invalid page operation.') } })
    expect(queue[0]).toMatchObject({ state: 'needs_user', reviewRevision: 8, approvedRevision: undefined, outcome: expect.stringContaining('Invalid page operation.') })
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

  it('keeps a failed pre-dispatch tab lookup ready and sends no submit command', async () => {
    getTab.mockRejectedValueOnce(new Error('The application tab is unavailable.'))
    expect(await approve()).toMatchObject({ ok: false, error: 'The application tab is unavailable.' })
    expect(queue[0]).toMatchObject({ state: 'ready_for_review' })
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it('does not reuse a success phrase that was already present before the submit command', async () => {
    sendMessage.mockImplementation(async (_tabId: number, message: { type: string }) => message.type === 'SUBMIT_APPROVED'
      ? { ok: true, data: { started: true, confirmationPresentAtStart: true } }
      : { ok: true, data: { title: 'Thank you for applying', jobDescription: '' } })
    const approval = approve()
    await vi.runAllTimersAsync()
    expect(await approval).toMatchObject({ ok: true, task: { state: 'submission_uncertain' } })
    expect(queue[0].outcome).toContain('outcome is unknown')
    expect(sendMessage.mock.calls.filter(([, message]) => message.type === 'SUBMIT_APPROVED')).toHaveLength(1)
  })

  it('confirms a late success for the same attempt after the initial 2.5-second check', async () => {
    sendMessage.mockImplementation(async (_tabId: number, message: { type: string }) => message.type === 'SUBMIT_APPROVED'
      ? { ok: true, data: { started: true } }
      : { ok: true, data: { title: 'Application in progress', jobDescription: '' } })
    const approval = approve()
    const attemptId = await waitForAttempt()
    await vi.advanceTimersByTimeAsync(2500)
    expect(await approval).toMatchObject({ ok: true, task: { state: 'submission_uncertain', submissionAttemptId: attemptId } })

    confirmAttempt('qa-004-task', 41, readyTask().url, attemptId)
    await flushWorkerMessages()
    expect(queue[0]).toMatchObject({ state: 'confirmation_observed', submissionAttemptId: attemptId, approvedRevision: 7 })
    expect(queue[0].outcome).toContain('Visible success confirmation')
    expect(sendMessage.mock.calls.filter(([, message]) => message.type === 'SUBMIT_APPROVED')).toHaveLength(1)
  })

  it('does not let an old confirmation update a cancelled task', async () => {
    const approval = approve()
    const attemptId = await waitForAttempt()
    queue[0] = { ...queue[0], state: 'cancelled' }
    confirmAttempt('qa-004-task', 41, readyTask().url, attemptId)
    await flushWorkerMessages()
    expect(queue[0]).toMatchObject({ state: 'cancelled', submissionAttemptId: attemptId })
    await vi.runAllTimersAsync()
    await approval
    expect(queue[0].state).toBe('cancelled')
  })

  it('ignores a stale response for a newer submission attempt and revision', async () => {
    const approval = approve()
    const oldAttemptId = await waitForAttempt()
    queue[0] = { ...queue[0], state: 'submitting', submissionAttemptId: 'newer-attempt-id', reviewRevision: 8, approvedRevision: 8 }
    confirmAttempt('qa-004-task', 41, readyTask().url, oldAttemptId)
    await flushWorkerMessages()
    expect(queue[0]).toMatchObject({ state: 'submitting', submissionAttemptId: 'newer-attempt-id', reviewRevision: 8, approvedRevision: 8 })
    await vi.runAllTimersAsync()
    await approval
    expect(queue[0]).toMatchObject({ state: 'submitting', submissionAttemptId: 'newer-attempt-id' })
  })

  it('requires an explicit, current user decision to reopen an uncertain task for review', async () => {
    await installWorker([readyTask({ state: 'submission_uncertain', approvedRevision: 7, submissionAttemptId: 'uncertain-attempt', outcome: 'Check the website.' })])
    expect(await resolveUncertain()).toMatchObject({ ok: true, task: { state: 'needs_user', reviewRevision: 8, approvedRevision: undefined, submissionAttemptId: 'uncertain-attempt' } })
    expect(queue[0].outcome).toContain('explicitly confirmed')
    expect(sendMessage).not.toHaveBeenCalled()
    confirmAttempt('qa-004-task', 41, readyTask().url, 'uncertain-attempt')
    await flushWorkerMessages()
    expect(queue[0].state).toBe('needs_user')
    expect(await approve()).toMatchObject({ ok: false, error: expect.stringMatching(/stale|already being processed/) })
    expect(queue[0].state).toBe('needs_user')
  })

  it('rejects user recovery after a matching late confirmation has already arrived', async () => {
    await installWorker([readyTask({ state: 'submission_uncertain', approvedRevision: 7, submissionAttemptId: 'uncertain-attempt' })])
    confirmAttempt('qa-004-task', 41, readyTask().url, 'uncertain-attempt')
    await flushWorkerMessages()
    expect(queue[0].state).toBe('confirmation_observed')
    expect(await resolveUncertain()).toMatchObject({ ok: false, error: expect.stringContaining('uncertain submission changed') })
    expect(queue[0].state).toBe('confirmation_observed')
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it('rejects explicit uncertainty recovery after the task URL changes', async () => {
    await installWorker([readyTask({ state: 'submission_uncertain', approvedRevision: 7, submissionAttemptId: 'uncertain-attempt' })])
    tabUrl = `${readyTask().url}?step=2`
    expect(await resolveUncertain()).toMatchObject({ ok: false, error: expect.stringContaining('Return to the reviewed page') })
    expect(queue[0].state).toBe('submission_uncertain')
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it('uses distinct submission attempt identities for distinct applications', async () => {
    const second = readyTask({ id: 'qa-004-task-2', tabId: 42 })
    await installWorker([readyTask(), second])
    const firstApproval = approve()
    const firstAttemptId = await waitForAttempt('qa-004-task')
    await vi.runAllTimersAsync()
    await firstApproval
    const secondApproval = approve({ taskId: second.id, tabId: second.tabId })
    const secondAttemptId = await waitForAttempt(second.id)
    expect(secondAttemptId).toEqual(expect.any(String))
    expect(secondAttemptId).not.toBe(firstAttemptId)
    await vi.runAllTimersAsync()
    await secondApproval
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
    expect(queue[0].outcome).toMatch(/No confirmation was visible/)
    expect(sendMessage.mock.calls.filter(([, message]) => message.type === 'SUBMIT_APPROVED')).toHaveLength(1)
  })

  it('recovers a persisted submitting task to uncertain without dispatching on worker startup', async () => {
    await installWorker([readyTask({ state: 'submitting', approvedRevision: 7, submissionAttemptId: 'persisted-attempt' })])
    for (let step = 0; step < 6; step += 1) await Promise.resolve()
    expect(queue[0]).toMatchObject({ state: 'submission_uncertain', approvedRevision: 7, submissionAttemptId: 'persisted-attempt', outcome: expect.stringContaining('Check the website') })
    expect(sendMessage).not.toHaveBeenCalled()
    confirmAttempt('qa-004-task', 41, readyTask().url, 'persisted-attempt')
    await flushWorkerMessages()
    expect(queue[0]).toMatchObject({ state: 'confirmation_observed', approvedRevision: 7, submissionAttemptId: 'persisted-attempt' })
    expect(sendMessage).not.toHaveBeenCalled()
  })
})
