import { fillPage, scanPage, submitPage, validatePage } from '../automation/dom'

function validStringPairs(value: unknown): value is Array<{ elementRef: string; value: string; replace?: boolean; checked?: boolean; optionValue?: string }> {
  return Array.isArray(value) && value.length <= 300 && value.every(item => item && typeof item === 'object' && typeof item.elementRef === 'string' && item.elementRef.length <= 80 && typeof item.value === 'string' && item.value.length <= 12000 && (item.replace === undefined || typeof item.replace === 'boolean') && (item.checked === undefined || typeof item.checked === 'boolean') && (item.optionValue === undefined || typeof item.optionValue === 'string'))
}
function validRequest(message: unknown): message is { type: string; values?: Array<{ elementRef: string; value: string; replace?: boolean }>; expectedFields?: Array<{ elementRef: string; value: string; checked?: boolean; optionValue?: string }>; expectedUrl?: string } {
  if (!message || typeof message !== 'object') return false
  const value = message as Record<string, unknown>
  if (value.type === 'SCAN' || value.type === 'VALIDATE') return true
  if (value.type === 'FILL') return validStringPairs(value.values)
  if (value.type === 'SUBMIT_APPROVED') return validStringPairs(value.expectedFields) && typeof value.expectedUrl === 'string' && value.expectedUrl.length <= 4096
  return false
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
      else sendResponse({ ok: true, data: submitPage(request.expectedFields ?? [], request.expectedUrl) })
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
