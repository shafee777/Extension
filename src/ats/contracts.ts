import type { DetectedField } from '../shared/domain'

export interface PageContext {
  url: string
  document: Document
  extractFields(source: DetectedField['source']): DetectedField[]
  fillField(field: DetectedField, value: string): { filled: boolean; reason?: string }
  validate(): { valid: boolean; issues: string[] }
}
export interface ATSDetection { detected: boolean; confidence: number; evidence: string[] }
export interface ATSAdapter {
  readonly id: string
  readonly name: string
  detect(context: PageContext): ATSDetection
  extractJobDetails(context: PageContext): { title: string; company: string; description: string }
  detectApplicationForm(context: PageContext): { detected: boolean; form: HTMLFormElement | null }
  extractFields(context: PageContext): DetectedField[]
  fillField(context: PageContext, field: DetectedField, value: string): { filled: boolean; reason?: string }
  validate(context: PageContext): { valid: boolean; issues: string[] }
}
