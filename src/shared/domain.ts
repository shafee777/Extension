import { z } from 'zod'

export const fieldTypeSchema = z.enum(['text', 'email', 'phone', 'number', 'textarea', 'select', 'radio', 'checkbox', 'file', 'date', 'custom'])
export type FieldType = z.infer<typeof fieldTypeSchema>
export type FieldStatus = 'detected' | 'mapped' | 'filled' | 'needs_input' | 'validation_failed'
export interface DetectedField {
  id: string; label: string; normalizedLabel: string; fieldType: FieldType; required: boolean
  options?: string[]; value: string; source: 'ats_adapter' | 'universal'; confidence: number
  status: FieldStatus; elementRef: string; mappedValue?: string; checked?: boolean; optionValue?: string; profilePath?: string; reason?: string
}
export interface CandidateProfile {
  schemaVersion: 1; updatedAt: string
  personal: { firstName: string; lastName: string; fullName: string; email: string; phone: string; location: string }
  education: Array<{ id: string; institution: string; degree: string; specialization: string; startDate: string; graduationDate: string; current: boolean; gpa: string }>
  skills: string[]; experience: Array<{ id: string; company: string; title: string; employmentType: string; startDate: string; endDate: string; responsibilities: string }>
  projects: Array<{ id: string; name: string; description: string; technologies: string; url: string }>; resumes: ResumeMetadata[]
  preferences: { relocation: string; availability: string; workAuthorization: string }
}
export interface ResumeMetadata { id: string; fileName: string; fileType: string; version: string; targetRole: string; createdAt: string }
export const defaultProfile: CandidateProfile = {
  schemaVersion: 1, updatedAt: new Date(0).toISOString(),
  personal: { firstName: '', lastName: '', fullName: '', email: '', phone: '', location: '' },
  education: [], skills: [], experience: [], projects: [], resumes: [], preferences: { relocation: '', availability: '', workAuthorization: '' },
}
export interface ReusableAnswer {
  id: string; originalQuestion: string; normalizedQuestion: string; category: 'personal' | 'education' | 'employment' | 'availability' | 'preferences' | 'work_authorization' | 'relocation' | 'other'
  answer: string; userConfirmed: boolean; reuseEnabled: boolean; sensitive: boolean; sourceApplication?: string
  createdAt: string; updatedAt: string; lastConfirmedAt?: string; expiresAt?: string; history: Array<{ answer: string; updatedAt: string }>
}
export type TaskState = 'queued' | 'detecting' | 'extracting' | 'mapping' | 'knowledge_lookup' | 'generating' | 'filling' | 'validating' | 'ready_for_review' | 'needs_user' | 'paused' | 'cancelled' | 'submitting' | 'confirmation_observed' | 'submission_uncertain' | 'submission_failed'
export interface ApplicationTask {
  id: string; tabId: number; url: string; company: string; title: string; jobDescription?: string; ats: string; engine: string; state: TaskState; fields: DetectedField[]; selectedResumeId?: string
  createdAt: string; updatedAt: string; reviewRevision: number; approvedRevision?: number; submissionAttemptId?: string; message?: string; outcome?: string
}
export interface ProviderConfig { id: string; provider: 'openai' | 'gemini' | 'claude' | 'mock'; model: string; endpoint?: string; apiKey: string; createdAt: string }
export interface AppSettings { activeProviderId: string; providerConfigs: ProviderConfig[]; reuseNonSensitiveAnswers: boolean }
export const defaultSettings: AppSettings = { activeProviderId: 'mock', providerConfigs: [{ id: 'mock', provider: 'mock', model: 'local-grounded-draft', apiKey: '', createdAt: new Date(0).toISOString() }], reuseNonSensitiveAnswers: true }

export function normalizeQuestion(input: string): string {
  return input.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()
}
export function id(): string { return crypto.randomUUID() }
export const profileSchema = z.object({
  schemaVersion: z.literal(1), updatedAt: z.string(),
  personal: z.object({ firstName: z.string(), lastName: z.string(), fullName: z.string(), email: z.string(), phone: z.string(), location: z.string() }),
  education: z.array(z.object({ id: z.string(), institution: z.string(), degree: z.string(), specialization: z.string(), startDate: z.string(), graduationDate: z.string(), current: z.boolean(), gpa: z.string() })),
  skills: z.array(z.string()), experience: z.array(z.object({ id: z.string(), company: z.string(), title: z.string(), employmentType: z.string(), startDate: z.string(), endDate: z.string(), responsibilities: z.string() })),
  projects: z.array(z.object({ id: z.string(), name: z.string(), description: z.string(), technologies: z.string(), url: z.string() })),
  resumes: z.array(z.object({ id: z.string(), fileName: z.string(), fileType: z.string(), version: z.string(), targetRole: z.string(), createdAt: z.string() })),
  preferences: z.object({ relocation: z.string(), availability: z.string(), workAuthorization: z.string() }),
})
