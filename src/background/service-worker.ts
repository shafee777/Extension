import { getQueue, getSettings, saveQueue } from '../persistence/store'
import { approvalMatches, recoverInterruptedTasks, rejectSubmissionPreflight, transitionTask } from '../application/queue'
import { providerFor } from '../ai/providers'
import { id } from '../shared/domain'
import type { ApplicationTask } from '../shared/domain'

chrome.runtime.onInstalled.addListener(() => { void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }) })
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const initialConfirmationCheckMs = 2500
const taskOperationsInFlight = new Set<string>()
const outcomeWrites = new Map<string, Promise<ApplicationTask | undefined>>()
let recoveryReady: Promise<void> = Promise.resolve()

async function recordSubmissionOutcome(taskId: string, attemptId: string, approvedRevision: number, confirmed: boolean, outcome: string): Promise<ApplicationTask | undefined> {
  const previous = outcomeWrites.get(taskId) ?? Promise.resolve(undefined)
  const current = previous.catch(() => undefined).then(async () => {
    const queue = await getQueue()
    const task = queue.find(item => item.id === taskId)
    if (!task || task.submissionAttemptId !== attemptId || task.approvedRevision !== approvedRevision || !['submitting', 'submission_uncertain'].includes(task.state)) return undefined
    const nextState = confirmed ? 'confirmation_observed' : 'submission_uncertain'
    const next = transitionTask(task, nextState, task.message)
    next.approvedRevision = task.approvedRevision
    next.submissionAttemptId = attemptId
    next.outcome = outcome
    next.updatedAt = new Date().toISOString()
    await saveQueue(queue.map(item => item.id === taskId ? next : item))
    return next
  })
  outcomeWrites.set(taskId, current)
  try { return await current } finally { if (outcomeWrites.get(taskId) === current) outcomeWrites.delete(taskId) }
}

async function resolveUncertainSubmission(taskId: string, attemptId: string, approvedRevision: number): Promise<ApplicationTask | undefined> {
  const previous = outcomeWrites.get(taskId) ?? Promise.resolve(undefined)
  const current = previous.catch(() => undefined).then(async () => {
    const queue = await getQueue()
    const task = queue.find(item => item.id === taskId)
    if (!task || task.state !== 'submission_uncertain' || task.submissionAttemptId !== attemptId || task.approvedRevision !== approvedRevision) return undefined
    const next = transitionTask(task, 'needs_user', 'You confirmed the prior submission was not received. Review the application again before a new approval.')
    next.reviewRevision = task.reviewRevision + 1
    next.approvedRevision = undefined
    next.submissionAttemptId = attemptId
    next.outcome = `You explicitly confirmed that submission attempt ${attemptId} was not received. A fresh review and approval are required before another attempt.`
    next.updatedAt = new Date().toISOString()
    await saveQueue(queue.map(item => item.id === taskId ? next : item))
    return next
  })
  outcomeWrites.set(taskId, current)
  try { return await current } finally { if (outcomeWrites.get(taskId) === current) outcomeWrites.delete(taskId) }
}

chrome.runtime.onMessage.addListener((raw: unknown, sender, respond) => {
  const message = raw as { type?: string; taskId?: string; tabId?: number; reviewRevision?: number }
  if (message.type === 'APPLICATION_FORM_CHANGED') {
    const tabId = sender.tab?.id
    if (tabId !== undefined) void recoveryReady.then(() => getQueue()).then(async queue => {
      const task = queue.find(item => item.tabId === tabId && ['mapping', 'ready_for_review', 'validating', 'filling'].includes(item.state))
      if (!task) return
      task.state = 'needs_user'; task.message = 'The application form changed. Re-scan and review the new fields before filling or submitting.'; task.reviewRevision += 1; task.approvedRevision = undefined; task.updatedAt = new Date().toISOString(); await saveQueue(queue)
    })
    return
  }
  if (message.type === 'SUBMISSION_CONFIRMED') {
    const confirmation = raw as { type?: string; taskId?: string; submissionAttemptId?: string; reviewRevision?: number; expectedUrl?: string }
    void (async () => {
      const taskId = confirmation.taskId
      const tabId = sender.tab?.id
      if (typeof taskId !== 'string' || !taskId || typeof confirmation.submissionAttemptId !== 'string' || !confirmation.submissionAttemptId || !Number.isInteger(confirmation.reviewRevision) || typeof confirmation.expectedUrl !== 'string' || tabId === undefined || sender.frameId !== 0 || !sender.url) return
      await recoveryReady
      const queue = await getQueue()
      const task = queue.find(item => item.id === taskId)
      if (!task || task.tabId !== tabId || task.url !== confirmation.expectedUrl || task.approvedRevision !== confirmation.reviewRevision) return
      try {
        if (new URL(sender.url).origin !== new URL(task.url).origin) return
      } catch { return }
      await recordSubmissionOutcome(task.id, confirmation.submissionAttemptId, confirmation.reviewRevision!, true, 'Visible success confirmation observed for this submission attempt.')
    })().catch(() => undefined)
    return
  }
  if (message.type === 'CONFIRM_UNCERTAIN_NOT_SUBMITTED') {
    const resolution = raw as { type?: string; taskId?: string; tabId?: number; submissionAttemptId?: string; reviewRevision?: number }
    let reservedTaskId: string | undefined
    void (async () => {
      if (!sender.url?.startsWith(`chrome-extension://${chrome.runtime.id}/`)) throw new Error('Submission recovery must come from the extension UI.')
      if (typeof resolution.taskId !== 'string' || !resolution.taskId || !Number.isInteger(resolution.tabId) || typeof resolution.submissionAttemptId !== 'string' || !resolution.submissionAttemptId || !Number.isInteger(resolution.reviewRevision)) throw new Error('Invalid submission recovery request.')
      if (taskOperationsInFlight.has(resolution.taskId)) throw new Error('This application is already processing another action.')
      taskOperationsInFlight.add(resolution.taskId)
      reservedTaskId = resolution.taskId
      await recoveryReady
      const before = (await getQueue()).find(item => item.id === resolution.taskId)
      if (!before || before.tabId !== resolution.tabId || before.state !== 'submission_uncertain' || before.submissionAttemptId !== resolution.submissionAttemptId || before.approvedRevision !== resolution.reviewRevision) throw new Error('The uncertain submission changed. Check the current task before recovery.')
      const tab = await chrome.tabs.get(before.tabId)
      if (tab.url !== before.url) throw new Error('The application tab changed. Return to the reviewed page before recovery.')
      const task = await resolveUncertainSubmission(before.id, resolution.submissionAttemptId, resolution.reviewRevision!)
      if (!task) throw new Error('A submission result arrived before recovery. Refresh the task and inspect its current state.')
      respond({ ok: true, task })
    })().catch(error => respond({ ok: false, error: error instanceof Error ? error.message : 'Submission recovery failed.' })).finally(() => {
      if (reservedTaskId) taskOperationsInFlight.delete(reservedTaskId)
    })
    return true
  }
  const request = raw as { type?: string; configId?: string; question?: string; company?: string; jobTitle?: string; jobDescription?: string; profileFacts?: string[] }
  if (request.type === 'GENERATE_DRAFT' || request.type === 'TEST_PROVIDER') {
    void (async () => {
      if (!sender.url?.startsWith(`chrome-extension://${chrome.runtime.id}/`)) throw new Error('Provider requests must come from extension UI.')
      const settings = await getSettings()
      const config = settings.providerConfigs.find(item => item.id === (request.configId || settings.activeProviderId))
      if (!config) throw new Error('The selected provider configuration is missing.')
      if (request.type === 'TEST_PROVIDER') {
        await providerFor(config).test(config)
        respond({ ok: true })
        return
      }
      if (typeof request.question !== 'string' || request.question.length > 2000 || typeof request.company !== 'string' || request.company.length > 500 || typeof request.jobTitle !== 'string' || request.jobTitle.length > 500 || typeof request.jobDescription !== 'string' || request.jobDescription.length > 12000 || !Array.isArray(request.profileFacts) || request.profileFacts.length > 30 || request.profileFacts.some(fact => typeof fact !== 'string' || fact.length > 2000)) throw new Error('Invalid AI draft request.')
      const draft = await providerFor(config).generate({ question: request.question, company: request.company, jobTitle: request.jobTitle, jobDescription: request.jobDescription, profileFacts: request.profileFacts }, config)
      respond({ ok: true, draft })
    })().catch(error => respond({ ok: false, error: error instanceof Error ? error.message : 'Provider request failed.' }))
    return true
  }
  if (message.type === 'CANCEL_APPLICATION_TASK') {
    let reservedTaskId: string | undefined
    void (async () => {
      if (!sender.url?.startsWith(`chrome-extension://${chrome.runtime.id}/`)) throw new Error('Task cancellation must come from the extension UI.')
      if (typeof message.taskId !== 'string' || !message.taskId) throw new Error('Invalid task cancellation request.')
      if (taskOperationsInFlight.has(message.taskId)) throw new Error('This application is already processing an approval or task change.')
      taskOperationsInFlight.add(message.taskId)
      reservedTaskId = message.taskId
    await recoveryReady
      const queue = await getQueue()
      const task = queue.find(item => item.id === message.taskId)
      if (!task) throw new Error('This application task is no longer in the queue.')
      const cancelled = transitionTask(task, 'cancelled', 'Application task cancelled by you.')
      await saveQueue(queue.map(item => item.id === task.id ? cancelled : item))
      respond({ ok: true, task: cancelled })
    })().catch(error => respond({ ok: false, error: error instanceof Error ? error.message : 'Task cancellation failed.' })).finally(() => {
      if (reservedTaskId) taskOperationsInFlight.delete(reservedTaskId)
    })
    return true
  }
  if (message.type !== 'APPROVE_AND_SUBMIT') return
  let reservedTaskId: string | undefined
  void (async () => {
    if (!sender.url?.startsWith(`chrome-extension://${chrome.runtime.id}/`)) throw new Error('Submission approval must come from the extension review screen.')
    if (typeof message.taskId !== 'string' || !message.taskId || !Number.isInteger(message.tabId) || !Number.isInteger(message.reviewRevision)) throw new Error('Invalid approval request.')
    if (taskOperationsInFlight.has(message.taskId)) throw new Error('An approval or task change for this application is already being processed.')
    taskOperationsInFlight.add(message.taskId)
    reservedTaskId = message.taskId
    await recoveryReady
    const queue = await getQueue(); const task = queue.find(t => t.id === message.taskId)
    if (!task || task.tabId !== message.tabId || !approvalMatches(task, message.reviewRevision!)) throw new Error('This application review is stale. Scan and review the current page again.')
    let currentTab: chrome.tabs.Tab
    try { currentTab = await chrome.tabs.get(task.tabId) }
    catch (error) {
      task.outcome = `Submission was not dispatched because the application tab could not be checked: ${error instanceof Error ? error.message : 'tab lookup failed.'}`
      task.updatedAt = new Date().toISOString()
      await saveQueue(queue)
      throw error
    }
    if (currentTab.url !== task.url) throw new Error('The application tab navigated after review. Re-scan and review the current page.')
    Object.assign(task, transitionTask(task, 'submitting'))
    task.approvedRevision = message.reviewRevision
    task.submissionAttemptId = id()
    await saveQueue(queue)
    try {
      const expectedFields = task.fields.map(f => ({ elementRef: f.elementRef, value: f.value, ...(f.checked !== undefined ? { checked: f.checked } : {}), ...(f.optionValue !== undefined ? { optionValue: f.optionValue } : {}) }))
      const result = await chrome.tabs.sendMessage(task.tabId, { type: 'SUBMIT_APPROVED', expectedFields, expectedUrl: task.url, taskId: task.id, submissionAttemptId: task.submissionAttemptId, reviewRevision: task.approvedRevision }) as { ok: boolean; data?: { started: boolean; reason?: string; confirmationPresentAtStart?: boolean } }
      if (!result?.ok || !result.data?.started) {
        const rejectionReason = result?.data?.reason || (!result?.ok ? (result as { error?: string } | undefined)?.error : undefined) || 'The page did not match the reviewed application. Review it again before submission.'
        Object.assign(task, rejectSubmissionPreflight(task, rejectionReason))
        task.submissionAttemptId = undefined
        task.outcome = `Submission was not dispatched because preflight rejected the page: ${rejectionReason}`
        await saveQueue(await getQueue().then(current => current.map(t => t.id === task.id ? task : t))); respond({ ok: true, task }); return
      }
      await delay(initialConfirmationCheckMs)
      const tab = await chrome.tabs.get(task.tabId)
      let text = ''
      try {
        const scan = await chrome.tabs.sendMessage(task.tabId, { type: 'SCAN' }) as { data?: { title?: string; jobDescription?: string } }
        text = `${scan.data?.title ?? ''} ${scan.data?.jobDescription ?? ''}`
      } catch { /* Navigation may have replaced the document; only URL evidence remains. */ }
      const confirmed = !result.data.confirmationPresentAtStart && /application (was )?submitted|thank you for applying|successfully applied|submission received|application complete/i.test(text)
      const recorded = await recordSubmissionOutcome(task.id, task.submissionAttemptId!, task.approvedRevision!, confirmed, confirmed ? 'Visible success confirmation observed for this submission attempt.' : `Submit action was initiated. No confirmation was visible at the initial ${initialConfirmationCheckMs} ms check${tab.url && tab.url !== task.url ? `; page navigated to ${new URL(tab.url).hostname}` : ''}. The outcome is unknown; check the website before any recovery decision.`)
      if (recorded) Object.assign(task, recorded)
      else {
        const current = (await getQueue()).find(item => item.id === task.id)
        if (current) Object.assign(task, current)
      }
    } catch (error) {
      const outcome = 'The submit command may have reached the page, but no reliable result was received. The outcome is unknown; check the website before any recovery decision.'
      const recorded = await recordSubmissionOutcome(task.id, task.submissionAttemptId!, task.approvedRevision!, false, outcome)
      if (recorded) Object.assign(task, recorded)
      else {
        const current = (await getQueue()).find(item => item.id === task.id)
        if (current) Object.assign(task, current)
      }
    }
    respond({ ok: true, task })
  })().catch(error => respond({ ok: false, error: error instanceof Error ? error.message : 'Submission approval failed.' })).finally(() => {
    if (reservedTaskId) taskOperationsInFlight.delete(reservedTaskId)
  })
  return true
})

chrome.tabs.onRemoved.addListener((tabId) => {
  void getQueue().then(queue => {
    let changed = false
    for (const task of queue) if (task.tabId === tabId && !['confirmation_observed', 'submission_failed', 'submission_uncertain', 'cancelled'].includes(task.state)) { task.state = task.state === 'submitting' ? 'submission_uncertain' : 'needs_user'; task.message = 'The application tab closed. Reopen the page and review the current state.'; task.updatedAt = new Date().toISOString(); changed = true }
    if (changed) return saveQueue(queue)
  })
})

// Startup recovery never resumes an operation against a stale document or submits work.
recoveryReady = getQueue().then(async queue => {
  const recovery = recoverInterruptedTasks(queue)
  if (recovery.changed) await saveQueue(recovery.tasks)
})
