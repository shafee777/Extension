import { fillPage, scanPage, submitPage, validatePage } from '../automation/dom'

function validStringPairs(value: unknown): value is Array<{ elementRef: string; value: string; replace?: boolean; checked?: boolean; optionValue?: string }> {
  return Array.isArray(value) && value.length <= 300 && value.every(item => item && typeof item === 'object' && typeof item.elementRef === 'string' && item.elementRef.length <= 80 && typeof item.value === 'string' && item.value.length <= 12000 && (item.replace === undefined || typeof item.replace === 'boolean') && (item.checked === undefined || typeof item.checked === 'boolean') && (item.optionValue === undefined || typeof item.optionValue === 'string'))
}
function validRequest(message: unknown): message is { type: string; values?: Array<{ elementRef: string; value: string; replace?: boolean }>; expectedFields?: Array<{ elementRef: string; value: string; checked?: boolean; optionValue?: string }>; expectedUrl?: string; taskId?: string; submissionAttemptId?: string; reviewRevision?: number } {
  if (!message || typeof message !== 'object') return false
  const value = message as Record<string, unknown>
  if (value.type === 'SCAN' || value.type === 'VALIDATE') return true
  if (value.type === 'FILL') return validStringPairs(value.values)
  if (value.type === 'SUBMIT_APPROVED') return validStringPairs(value.expectedFields) && typeof value.expectedUrl === 'string' && value.expectedUrl.length <= 4096 && typeof value.taskId === 'string' && value.taskId.length <= 200 && typeof value.submissionAttemptId === 'string' && value.submissionAttemptId.length <= 200 && Number.isInteger(value.reviewRevision)
  return false
}
const confirmationSignals = [
  /application (was )?submitted/i,
  /thank you for applying/i,
  /successfully applied/i,
  /submission received/i,
  /application complete/i,
]
function visibleText(): string { return `${document.title} ${document.body?.innerText ?? document.body?.textContent ?? ''}` }
function observeSubmissionConfirmation(taskId: string, submissionAttemptId: string, reviewRevision: number, expectedUrl: string): { stop: () => void; confirmationPresentAtStart: boolean } {
  const initialText = visibleText()
  const initialSignals = confirmationSignals.map((pattern, index) => pattern.test(initialText) ? index : -1).filter(index => index >= 0)
  let sent = false
  const observer = new MutationObserver(() => {
    if (sent) return
    const nextText = visibleText()
    if (!confirmationSignals.some((pattern, index) => !initialSignals.includes(index) && pattern.test(nextText))) return
    sent = true
    observer.disconnect()
    void chrome.runtime.sendMessage({ type: 'SUBMISSION_CONFIRMED', taskId, submissionAttemptId, reviewRevision, expectedUrl }).catch(() => undefined)
  })
  observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title'] })
  return { stop: () => observer.disconnect(), confirmationPresentAtStart: initialSignals.length > 0 }
}
const contentGlobal = globalThis as typeof globalThis & { __internTrackerApplyListener?: boolean }
if (!contentGlobal.__internTrackerApplyListener) {
  contentGlobal.__internTrackerApplyListener = true
  chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
    if (!validRequest(message)) { sendResponse({ ok: false, error: 'Invalid page operation.' }); return true }
    try {
      const request = message
      if (request.type === 'SCAN') sendResponse({ ok: true, data: scanPage() })
      else if (request.type === 'FILL') sendResponse({ ok: true, data: fillPage(request.values ?? []) })
      else if (request.type === 'VALIDATE') sendResponse({ ok: true, data: validatePage() })
      else {
        const observation = observeSubmissionConfirmation(request.taskId!, request.submissionAttemptId!, request.reviewRevision!, request.expectedUrl!)
        const result = submitPage(request.expectedFields ?? [], request.expectedUrl)
        if (!result.started) observation.stop()
        sendResponse({ ok: true, data: { ...result, confirmationPresentAtStart: observation.confirmationPresentAtStart } })
      }
    } catch { sendResponse({ ok: false, error: 'Page operation failed. Inspect the application and try again.' }) }
    return true
  })
  let lastFormSignature = ''
  let mutationTimer = 0
  const updateSignature = () => scanPage().fields.map(field => `${field.elementRef}:${field.fieldType}:${field.required}:${field.label}`).join('|')
  lastFormSignature = updateSignature()
  const observer = new MutationObserver(() => {
    window.clearTimeout(mutationTimer)
    mutationTimer = window.setTimeout(() => {
      const next = updateSignature()
      if (next !== lastFormSignature) {
        lastFormSignature = next
        void chrome.runtime.sendMessage({ type: 'APPLICATION_FORM_CHANGED' })
      }
    }, 350)
  })
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['id', 'name', 'type', 'required', 'aria-required', 'disabled', 'class'] })
}
