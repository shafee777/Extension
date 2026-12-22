import { getQueue, getSettings, saveQueue } from '../persistence/store'
import { approvalMatches, recoverInterruptedTasks, rejectSubmissionPreflight, transitionTask } from '../application/queue'
import { providerFor } from '../ai/providers'

chrome.runtime.onInstalled.addListener(() => { void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }) })
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const taskOperationsInFlight = new Set<string>()

chrome.runtime.onMessage.addListener((raw: unknown, sender, respond) => {
  const message = raw as { type?: string; taskId?: string; tabId?: number; reviewRevision?: number }
  if (message.type === 'APPLICATION_FORM_CHANGED') {
    const tabId = sender.tab?.id
    if (tabId !== undefined) void getQueue().then(async queue => {
      const task = queue.find(item => item.tabId === tabId && ['mapping', 'ready_for_review', 'validating', 'filling'].includes(item.state))
      if (!task) return
      task.state = 'needs_user'; task.message = 'The application form changed. Re-scan and review the new fields before filling or submitting.'; task.reviewRevision += 1; task.approvedRevision = undefined; task.updatedAt = new Date().toISOString(); await saveQueue(queue)
    })
    return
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
    const queue = await getQueue(); const task = queue.find(t => t.id === message.taskId)
    if (!task || task.tabId !== message.tabId || !approvalMatches(task, message.reviewRevision!)) throw new Error('This application review is stale. Scan and review the current page again.')
    const currentTab = await chrome.tabs.get(task.tabId)
    if (currentTab.url !== task.url) throw new Error('The application tab navigated after review. Re-scan and review the current page.')
    Object.assign(task, transitionTask(task, 'submitting'))
    task.approvedRevision = message.reviewRevision
    await saveQueue(queue)
    let dispatchAttempted = false
    try {
      const expectedFields = task.fields.map(f => ({ elementRef: f.elementRef, value: f.value, ...(f.checked !== undefined ? { checked: f.checked } : {}), ...(f.optionValue !== undefined ? { optionValue: f.optionValue } : {}) }))
      dispatchAttempted = true
      const result = await chrome.tabs.sendMessage(task.tabId, { type: 'SUBMIT_APPROVED', expectedFields, expectedUrl: task.url }) as { ok: boolean; data?: { started: boolean; reason?: string } }
      if (!result?.ok || !result.data?.started) {
        Object.assign(task, rejectSubmissionPreflight(task, result?.data?.reason || 'The page did not match the reviewed application. Review it again before submission.'))
        await saveQueue(await getQueue().then(current => current.map(t => t.id === task.id ? task : t))); respond({ ok: true, task }); return
      }
      await delay(2500)
      const tab = await chrome.tabs.get(task.tabId)
      let text = ''
      try {
        const scan = await chrome.tabs.sendMessage(task.tabId, { type: 'SCAN' }) as { data?: { title?: string; jobDescription?: string } }
        text = `${scan.data?.title ?? ''} ${scan.data?.jobDescription ?? ''}`
      } catch { /* Navigation may have replaced the document; only URL evidence remains. */ }
      const confirmed = /application (was )?submitted|thank you for applying|successfully applied|submission received|application complete/i.test(text)
      task.state = confirmed ? 'confirmation_observed' : 'submission_uncertain'
      task.outcome = confirmed ? 'Visible confirmation text observed after approval.' : `Submit action was initiated. Confirmation was not observed${tab.url && tab.url !== task.url ? `; page navigated to ${new URL(tab.url).hostname}` : ''}. Check the website before retrying.`
    } catch (error) {
      task.state = dispatchAttempted ? 'submission_uncertain' : 'submission_failed'; task.outcome = dispatchAttempted ? 'The submit request may have reached the page, but no reliable result was received. Check the website before retrying.' : error instanceof Error ? error.message : 'Submission failed.'
    }
    task.updatedAt = new Date().toISOString(); await saveQueue(await getQueue().then(current => current.map(t => t.id === task.id ? task : t)))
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
void getQueue().then(async queue => {
  const recovery = recoverInterruptedTasks(queue)
  if (recovery.changed) await saveQueue(recovery.tasks)
})
