import { afterEach, describe, expect, it, vi } from 'vitest'
import { getQueue, saveQueue } from '../src/persistence/store'
import { approvalMatches, canTransition, recoverInterruptedTasks, rejectSubmissionPreflight, safeToRetryPreparation, transitionTask } from '../src/application/queue'
import type { ApplicationTask, TaskState } from '../src/shared/domain'

function task(state: TaskState = 'mapping'): ApplicationTask {
  return { id: 'task-1', tabId: 1, url: 'https://example.test/apply', company: 'Example', title: 'Intern', ats: 'Unknown/custom', engine: 'Universal', state, fields: [], createdAt: '', updatedAt: '', reviewRevision: 3 }
}

describe('application queue pause and recovery', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('does not allow pausing a task that is ready for review', () => {
    expect(canTransition('ready_for_review', 'paused')).toBe(false)
    expect(() => transitionTask(task('ready_for_review'), 'paused')).toThrow('Invalid application task transition')
  })

  it('resumes a paused preparation task into mapping and invalidates its prior review', () => {
    const paused = transitionTask(task('mapping'), 'paused', 'Preparation paused by you.')
    const resumed = transitionTask(paused, 'mapping', 'Preparation resumed by you.')
    expect(paused.state).toBe('paused')
    expect(resumed).toMatchObject({ state: 'mapping', reviewRevision: 4, approvedRevision: undefined })
  })

  it('allows pause from every supported preparation state', () => {
    const supported: TaskState[] = ['queued', 'detecting', 'extracting', 'mapping', 'knowledge_lookup', 'generating', 'filling', 'validating', 'needs_user']
    for (const state of supported) expect(canTransition(state, 'paused'), `${state} -> paused`).toBe(true)
  })

  it('rejects pause from review, paused, and submission outcome states', () => {
    const unsupported: TaskState[] = ['ready_for_review', 'paused', 'cancelled', 'submitting', 'confirmation_observed', 'submission_uncertain', 'submission_failed']
    for (const state of unsupported) expect(canTransition(state, 'paused'), `${state} -> paused`).toBe(false)
  })

  it('continues rejecting arbitrary invalid transitions', () => {
    expect(() => transitionTask(task('submitting'), 'paused')).toThrow('Invalid application task transition: submitting → paused')
    expect(transitionTask(task('ready_for_review'), 'cancelled').state).toBe('cancelled')
    expect(transitionTask(task('paused'), 'cancelled').state).toBe('cancelled')
  })

  it('persists a paused task in local extension storage', async () => {
    const storage: Record<string, unknown> = {}
    vi.stubGlobal('chrome', { storage: { local: {
      async get(key: string) { return { [key]: storage[key] } },
      async set(values: Record<string, unknown>) { Object.assign(storage, values) },
    } } })
    await saveQueue([transitionTask(task('mapping'), 'paused', 'Preparation paused by you.')])
    expect((await getQueue())[0]).toMatchObject({ id: 'task-1', state: 'paused', message: 'Preparation paused by you.' })
  })

  it('does not permit submission approval while paused', () => {
    expect(approvalMatches(task('paused'), 3)).toBe(false)
    expect(safeToRetryPreparation('paused')).toBe(true)
  })

  it('invalidates the reviewed revision when a field is edited', () => {
    const reviewed = task('ready_for_review')
    const edited = transitionTask(reviewed, 'mapping')
    expect(edited).toMatchObject({ reviewRevision: reviewed.reviewRevision + 1, approvedRevision: undefined })
    expect(approvalMatches(edited, reviewed.reviewRevision)).toBe(false)
  })

  it('allows a rejected submit preflight to return for user review', () => {
    expect(canTransition('submitting', 'needs_user')).toBe(true)
    const rejected = transitionTask({ ...task('submitting'), approvedRevision: 3 }, 'needs_user', 'A reviewed field changed after approval.')
    expect(rejected).toMatchObject({ state: 'needs_user', approvedRevision: undefined })
    expect(approvalMatches(rejected, rejected.reviewRevision)).toBe(false)
  })
  it('clears approval, advances review revision, and persists rejected preflight state', async () => {
    const storage: Record<string, unknown> = {}
    vi.stubGlobal('chrome', { storage: { local: {
      async get(key: string) { return { [key]: storage[key] } },
      async set(values: Record<string, unknown>) { Object.assign(storage, values) },
    } } })
    const submitting = { ...task('submitting'), approvedRevision: 3 }
    await saveQueue([submitting])
    const rejected = rejectSubmissionPreflight(submitting, 'A reviewed radio option changed.')
    await saveQueue([rejected])
    expect(await getQueue()).toMatchObject([{ state: 'needs_user', message: 'A reviewed radio option changed.', reviewRevision: 4, approvedRevision: undefined }])
    expect(approvalMatches(rejected, rejected.reviewRevision)).toBe(false)
  })

  it('leaves paused tasks unchanged during service-worker recovery', () => {
    const paused = task('paused')
    const recovery = recoverInterruptedTasks([paused])
    expect(recovery).toEqual({ tasks: [paused], changed: false })
  })

  it('recovers an interrupted submission as uncertain without leaving it approvable', () => {
    const submitting = { ...task('submitting'), approvedRevision: 3, submissionAttemptId: 'attempt-1' }
    const recovery = recoverInterruptedTasks([submitting])
    expect(recovery).toMatchObject({
      changed: true,
      tasks: [{ state: 'submission_uncertain', approvedRevision: 3, submissionAttemptId: 'attempt-1', outcome: expect.stringContaining('Check the website') }],
    })
    expect(approvalMatches(recovery.tasks[0], 3)).toBe(false)
    expect(recoverInterruptedTasks(recovery.tasks).changed).toBe(false)
  })

  it('allows only late confirmation from an uncertain outcome and does not reopen approval', () => {
    const uncertain = { ...task('submission_uncertain'), approvedRevision: 3, submissionAttemptId: 'attempt-1' }
    const confirmed = transitionTask(uncertain, 'confirmation_observed')
    expect(confirmed).toMatchObject({ state: 'confirmation_observed', approvedRevision: undefined, submissionAttemptId: 'attempt-1' })
    expect(canTransition('submission_uncertain', 'submitting')).toBe(false)
    expect(() => transitionTask(uncertain, 'submitting')).toThrow('Invalid application task transition')
  })

  it('allows an explicit user resolution to reopen review without approving submission', () => {
    const uncertain = { ...task('submission_uncertain'), approvedRevision: 3, submissionAttemptId: 'attempt-1' }
    const reopened = transitionTask(uncertain, 'needs_user', 'User confirmed prior attempt was not received.')
    expect(reopened).toMatchObject({ state: 'needs_user', approvedRevision: undefined, submissionAttemptId: 'attempt-1' })
    expect(approvalMatches(reopened, reopened.reviewRevision)).toBe(false)
    expect(canTransition('submission_uncertain', 'submitting')).toBe(false)
  })
})
