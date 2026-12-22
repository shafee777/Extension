import type { ATSAdapter, ATSDetection, PageContext } from './contracts'
import { extractJobDescription } from '../automation/job-context'

export const greenhouseAdapter: ATSAdapter = {
  id: 'greenhouse',
  name: 'Greenhouse',
  detect(context: PageContext): ATSDetection {
    const host = new URL(context.url).hostname.toLowerCase()
    const hosted = /(^|\.)greenhouse\.io$/.test(host)
    const form = context.document.querySelector('#application_form, form[id*="application" i], form[class*="application" i]')
    const boardUrl = /(^|\.)boards\.greenhouse\.io$|(^|\.)job-boards\.greenhouse\.io$/.test(host)
    const detected = hosted && (Boolean(form) || (boardUrl && context.document.forms.length > 0))
    return { detected, confidence: detected ? 0.98 : hosted ? 0.68 : 0, evidence: [hosted ? 'Greenhouse host' : '', form ? 'Application form signature' : boardUrl && context.document.forms.length ? 'Greenhouse board URL with form' : ''].filter(Boolean) }
  },
  extractJobDetails(context) {
    const title = context.document.querySelector('h1')?.textContent?.trim() || context.document.title
    const company = context.document.querySelector('[data-company], .company-name, [class*="companyName"]')?.textContent?.trim() || ''
    const description = extractJobDescription(context.document)
    return { title, company, description }
  },
  detectApplicationForm(context) {
    const form = context.document.querySelector<HTMLFormElement>('#application_form, form[id*="application" i], form[class*="application" i]')
    return { detected: Boolean(form), form }
  },
  extractFields(context) { return context.extractFields('ats_adapter') },
  fillField(context, field, value) { return context.fillField(field, value) },
  validate(context) { return context.validate() },
}
