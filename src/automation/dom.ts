import type { DetectedField, FieldType } from '../shared/domain'
import { detectATS } from '../ats/registry'
import type { PageContext } from '../ats/contracts'
import { extractJobDescription } from './job-context'

export interface PageScan { relevant: boolean; ats: string; engine: string; title: string; company: string; jobDescription: string; fields: DetectedField[]; warning?: string }
const selector = 'input:not([type="hidden"]), textarea, select'
const refs = new WeakMap<Element, string>()
const elementsByRef = new Map<string, Element>()
let nextRef = 0
function visible(el: HTMLElement): boolean { const style = getComputedStyle(el); return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0 }
function applicationElements(): Array<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement> {
  const forms = [...document.forms].map(form => {
    const controls = [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(selector)].filter(el => visible(el) && !el.disabled)
    const marker = `${form.id} ${form.name} ${form.getAttribute('aria-label') ?? ''} ${form.className}`
    const score = Math.min(controls.length, 12) + (/application|candidate|apply|career|job/i.test(marker) ? 6 : 0) - (/newsletter|login|sign.?in|search/i.test(marker) ? 8 : 0)
    return { controls, score }
  }).filter(({ controls }) => controls.length)
  forms.sort((a, b) => b.score - a.score)
  if (forms[0] && forms[0].score >= 4) return forms[0].controls
  const standalone = [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(selector)].filter(el => !el.form && visible(el) && !el.disabled)
  const context = `${location.href} ${document.title}`
  return /application|apply|career|job/i.test(context) ? standalone : []
}
function elementRef(el: Element): string {
  let value = refs.get(el)
  if (!value) { value = `field-${++nextRef}`; refs.set(el, value) }
  elementsByRef.set(value, el)
  return value
}
function labelFor(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): string {
  const labels = [...(el.labels ?? [])].map(l => (l.innerText || l.textContent || '').trim()).filter(Boolean)
  return labels[0] || el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.getAttribute('title') || el.name || el.id || (el.closest('label')?.innerText || el.closest('label')?.textContent || '').trim() || (el.parentElement?.innerText || el.parentElement?.textContent || '').trim().slice(0, 120) || ''
}
function confidenceFor(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, label: string): number {
  const signals = Number(Boolean(el.labels?.length)) + Number(Boolean(el.name)) + Number(Boolean(el.id)) + Number(Boolean(el.getAttribute('aria-label'))) + Number(Boolean(el.getAttribute('placeholder')))
  const fromAssociatedLabel = Boolean(el.labels?.length || el.closest('label'))
  if (fromAssociatedLabel) return 0.94
  return Math.min(0.78, 0.32 + signals * 0.09 + (label.length > 8 ? 0.07 : 0))
}
function typeOf(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): FieldType {
  if (el instanceof HTMLTextAreaElement) return 'textarea'
  if (el instanceof HTMLSelectElement) return 'select'
  const type = el.type.toLowerCase()
  if (type === 'email') return 'email'; if (type === 'tel') return 'phone'; if (type === 'number') return 'number'; if (type === 'radio') return 'radio'; if (type === 'checkbox') return 'checkbox'; if (type === 'file') return 'file'; if (type === 'date') return 'date'
  return 'text'
}
export function detectAts(url: string, signatures: string, document: Document = globalThis.document): { ats: string; supported: boolean } {
  const context: PageContext = { url, document, extractFields: () => [], fillField: () => ({ filled: false }), validate: () => ({ valid: false, issues: [] }) }
  const match = detectATS(context, signatures)
  return { ats: match.ats, supported: match.supported }
}
function extractFields(elements: Array<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>, source: DetectedField['source']): DetectedField[] {
  return elements.map((el): DetectedField => {
    const options = el instanceof HTMLSelectElement ? [...el.options].map(option => option.text.trim()).filter(Boolean) : undefined
    const label = labelFor(el)
    const current = el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio') ? (el.checked ? el.value || 'yes' : '') : el instanceof HTMLInputElement && el.type === 'file' ? el.files?.[0]?.name ?? '' : el.value
    const ref = elementRef(el)
    const isChoice = el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')
    return { id: ref, elementRef: ref, label, normalizedLabel: label.toLowerCase().replace(/\s+/g, ' ').trim(), fieldType: typeOf(el), required: el.required || el.getAttribute('aria-required') === 'true', options, value: current, ...(isChoice ? { checked: el.checked, optionValue: el.value } : {}), confidence: confidenceFor(el, label), source, status: current ? 'detected' : 'needs_input' }
  })
}
export function scanPage(): PageScan {
  const elements = applicationElements()
  const signatures = [...document.querySelectorAll('[id], [class], [data-automation-id], [data-testid]')].map(el => `${el.id} ${typeof el.className === 'string' ? el.className : ''} ${el.getAttribute('data-automation-id') ?? ''} ${el.getAttribute('data-testid') ?? ''}`).join(' ').slice(0, 30000)
  const context: PageContext = { url: location.href, document, extractFields: source => extractFields(applicationElements(), source), fillField: (field, value) => { const result = fillPage([{ elementRef: field.elementRef, value }]); return { filled: result.filled.includes(field.elementRef), reason: result.skipped.length ? 'Field could not be safely filled.' : undefined } }, validate: validatePage }
  const resolution = detectATS(context, signatures)
  const ats = { ats: resolution.ats, supported: resolution.supported }
  const relevant = elements.length > 0
  const fields = resolution.adapter ? resolution.adapter.extractFields(context) : extractFields(elements, 'universal')
  const job = resolution.adapter?.extractJobDetails(context)
  const title = job?.title || document.querySelector('h1')?.textContent?.trim() || document.title
  const headings = [...document.querySelectorAll('h1,h2')].map(h => h.textContent?.trim() || '').filter(Boolean)
  const company = job?.company || document.querySelector('[data-company], .company-name, [class*="companyName"]')?.textContent?.trim() || headings.find(h => h !== title) || ''
  const description = job?.description || extractJobDescription(document)
  return { relevant, ats: ats.ats, engine: ats.supported ? `${ats.ats} adapter` : 'Universal browser automation', title, company, jobDescription: description, fields, warning: document.querySelector('iframe') ? 'This page contains an iframe; fields inside other origins may not be visible.' : undefined }
}
function fieldElements(): Array<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement> {
  return applicationElements()
}
export function fillPage(values: Array<{ elementRef: string; value: string; replace?: boolean }>): { filled: string[]; skipped: string[]; failed: string[] } {
  const els = fieldElements(); const filled: string[] = []; const skipped: string[] = []; const failed: string[] = []
  for (const item of values) {
    const el = elementsByRef.get(item.elementRef) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | undefined
    if (!el || !el.isConnected || !els.includes(el)) { skipped.push(item.elementRef); continue }
    if (el instanceof HTMLInputElement && el.type === 'file') { skipped.push(item.elementRef); continue }
    if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
      if (el.type === 'checkbox') {
        const normalized = item.value.trim().toLowerCase()
        const checked = ['yes', 'true', '1', 'checked'].includes(normalized) ? true : ['no', 'false', '0', 'unchecked'].includes(normalized) ? false : undefined
        if (checked === undefined) { failed.push(item.elementRef); continue }
        if (!item.replace && el.checked !== checked) { skipped.push(item.elementRef); continue }
        el.checked = checked
      } else {
        const normalized = item.value.trim().toLowerCase()
        const label = labelFor(el).trim().toLowerCase()
        if (normalized === 'no' || normalized === 'false' || normalized === 'unchecked' || normalized === '') { skipped.push(item.elementRef); continue }
        if (normalized !== el.value.trim().toLowerCase() && normalized !== label) { failed.push(item.elementRef); continue }
        if (!item.replace) { skipped.push(item.elementRef); continue }
        el.checked = true
      }
    } else if (el instanceof HTMLSelectElement) {
      const option = [...el.options].find(o => o.value.toLowerCase() === item.value.toLowerCase() || o.text.trim().toLowerCase() === item.value.trim().toLowerCase())
      if (!option) { failed.push(item.elementRef); continue }
      if (el.value.trim() && el.value !== option.value && !item.replace) { skipped.push(item.elementRef); continue }
      el.value = option.value
    } else {
      if (el.value.trim() && el.value !== item.value && !item.replace) { skipped.push(item.elementRef); continue }
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
      Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, item.value)
    }
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); filled.push(item.elementRef)
  }
  return { filled, skipped, failed }
}
function validInternationalPhone(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return true
  if (!/^\+?[0-9\s().-]+$/.test(trimmed)) return false
  const digits = trimmed.replace(/\D/g, '')
  return digits.length >= 7 && digits.length <= 15
}
export function validatePage(): { valid: boolean; issues: string[] } {
  const issues = fieldElements().flatMap(el => {
    const label = labelFor(el) || el.name || el.id || 'Required field'
    if (!el.checkValidity()) return [label]
    if (el instanceof HTMLInputElement && el.type === 'tel' && !validInternationalPhone(el.value)) return [`${label}: enter 7–15 digits, optionally starting with +; spaces, parentheses, dots, and hyphens are allowed.`]
    return []
  })
  return { valid: issues.length === 0, issues: [...new Set(issues)] }
}
export function submitPage(expectedFields: Array<{ elementRef: string; value: string; checked?: boolean; optionValue?: string }>, expectedUrl = location.href): { started: boolean; reason?: string } {
  if (location.href !== expectedUrl) return { started: false, reason: 'The application URL changed after review. Re-scan and review the current page.' }
  if (document.querySelector('[class*="captcha" i], iframe[src*="captcha" i], [id*="captcha" i]')) return { started: false, reason: 'CAPTCHA detected. Complete it manually before continuing.' }
  if (document.querySelector('input[type="password"]')) return { started: false, reason: 'Login or password field detected. Sign in manually and review the page.' }
  const form = fieldElements().map(el => el.form).find((candidate): candidate is HTMLFormElement => !!candidate)
  if (!form) return { started: false, reason: 'No application form was found.' }
  const currentElements = fieldElements()
  if (expectedFields.length !== currentElements.length) return { started: false, reason: 'The reviewed application fields changed. Re-scan and review the page again.' }
  for (const expected of expectedFields) {
    const current = elementsByRef.get(expected.elementRef) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | undefined
    if (!current?.isConnected) return { started: false, reason: 'The reviewed application form changed. Re-scan and review it again.' }
    const isChoice = current instanceof HTMLInputElement && (current.type === 'checkbox' || current.type === 'radio')
    if (isChoice) {
      if (expected.checked === undefined || expected.checked !== current.checked) return { started: false, reason: 'A reviewed checkbox or radio selection changed. Review the application again.' }
      if (expected.optionValue === undefined || expected.optionValue !== current.value) return { started: false, reason: 'A reviewed checkbox or radio option changed. Review the application again.' }
      const answer = current.checked ? current.value || 'yes' : ''
      if (answer.trim() !== expected.value.trim()) return { started: false, reason: 'A reviewed field changed after approval. Re-scan and review the application again.' }
      continue
    }
    const actual = current instanceof HTMLInputElement && current.type === 'file' ? current.files?.[0]?.name ?? '' : current.value
    if (actual.trim() !== expected.value.trim()) return { started: false, reason: 'A reviewed field changed after approval. Re-scan and review the application again.' }
  }
  if (!form.checkValidity()) { form.reportValidity(); return { started: false, reason: 'The browser reports invalid or missing required fields.' } }
  const button = form.querySelector<HTMLButtonElement | HTMLInputElement>('button[type="submit"], input[type="submit"]')
  if (!button || button.disabled) return { started: false, reason: 'A clear, enabled submit button was not found.' }
  form.requestSubmit(button instanceof HTMLButtonElement ? button : undefined)
  return { started: true }
}
