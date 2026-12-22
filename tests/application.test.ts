import { describe, expect, it } from 'vitest'
import { mapField } from '../src/application/mapping'
import { classifyQuestion, findReusableAnswer } from '../src/application/knowledge'
import { defaultProfile, normalizeQuestion, profileSchema, type DetectedField, type ReusableAnswer } from '../src/shared/domain'
import { approvalMatches, canTransition, transitionTask } from '../src/application/queue'

function field(label: string): DetectedField { return { id: '1', elementRef: 'field-0', label, normalizedLabel: label.toLowerCase(), fieldType: 'text', required: true, value: '', confidence: 0.5, source: 'universal', status: 'detected' } }
function answer(overrides: Partial<ReusableAnswer> = {}): ReusableAnswer { const question = 'Are you willing to relocate?'; return { id: 'a1', originalQuestion: question, normalizedQuestion: normalizeQuestion(question), category: 'relocation', answer: 'Yes, for the right role.', userConfirmed: true, reuseEnabled: true, sensitive: false, createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(), history: [], ...overrides } }

describe('deterministic candidate mapping', () => {
  it('validates repeatable profile records', () => {
    expect(profileSchema.safeParse({ ...defaultProfile, education: [{ id: 'e1', institution: 'University', degree: 'BSc', specialization: 'CS', startDate: '2024', graduationDate: '2027', current: true, gpa: '3.8' }], experience: [{ id: 'x1', company: 'Acme', title: 'Intern', employmentType: 'Internship', startDate: '2025', endDate: '2025', responsibilities: 'Built tools' }], projects: [{ id: 'p1', name: 'Tracker', description: 'A tracker', technologies: 'TypeScript', url: 'https://example.test' }] })).toMatchObject({ success: true })
  })
  it('maps verified contact and education fields without AI', () => {
    const profile = { ...defaultProfile, personal: { ...defaultProfile.personal, firstName: 'Ada', email: 'ada@example.com' }, education: [{ id: 'e1', institution: 'Example University', degree: 'BSc', specialization: 'Computer Science', startDate: '', graduationDate: '', current: true, gpa: '' }] }
    expect(mapField(field('First name'), profile)).toMatchObject({ mappedValue: 'Ada', profilePath: 'personal.firstName', confidence: 0.95 })
    expect(mapField(field('Email address'), profile).mappedValue).toBe('ada@example.com')
    expect(mapField(field('University name'), profile).mappedValue).toBe('Example University')
  })
  it('does not fabricate missing or ambiguous candidate facts', () => {
    expect(mapField(field('Phone number'), defaultProfile)).toMatchObject({ status: 'needs_input' })
    expect(mapField(field('Phone number'), defaultProfile)).not.toHaveProperty('mappedValue')
    expect(mapField(field('Tell us why you want this position'), defaultProfile).status).toBe('needs_input')
    expect(mapField(field('Are you authorized to work in this country?'), { ...defaultProfile, preferences: { ...defaultProfile.preferences, workAuthorization: 'Yes' } }).status).toBe('needs_input')
  })
  it('preserves values already present in the application page', () => {
    expect(mapField({ ...field('First name'), value: 'User entered' }, defaultProfile)).toMatchObject({ value: 'User entered' })
    expect(mapField({ ...field('First name'), value: 'User entered' }, defaultProfile)).not.toHaveProperty('mappedValue')
  })
})

describe('reusable application knowledge', () => {
  it('normalizes equivalent questions and offers confirmed reusable answers', () => {
    expect(findReusableAnswer('Would you be open to relocating for this position?', [answer()])?.answer).toBe('Yes, for the right role.')
  })
  it('never automatically reuses sensitive, unconfirmed, disabled, or expired answers', () => {
    expect(findReusableAnswer('Are you willing to relocate?', [answer({ sensitive: true })])).toBeUndefined()
    expect(findReusableAnswer('Are you willing to relocate?', [answer({ userConfirmed: false })])).toBeUndefined()
    expect(findReusableAnswer('Are you willing to relocate?', [answer({ reuseEnabled: false })])).toBeUndefined()
    expect(findReusableAnswer('Are you willing to relocate?', [answer({ expiresAt: '2000-01-01T00:00:00Z' })])).toBeUndefined()
    expect(findReusableAnswer('Are you willing to relocate?', [answer()], false)).toBeUndefined()
  })
  it('classifies changing work authorization separately', () => {
    expect(classifyQuestion('Will you require visa sponsorship?')).toBe('work_authorization')
    expect(classifyQuestion('When can you start?')).toBe('availability')
    expect(classifyQuestion('Why are you interested in this role?')).toBe('other')
    expect(classifyQuestion('Why this job?')).toBe('other')
  })
})

describe('persistent application queue and approval gate', () => {
  const task = { id: 'task1', tabId: 1, url: 'https://example.test/apply', company: 'Example', title: 'Intern', ats: 'Unknown/custom', engine: 'Universal', state: 'ready_for_review' as const, fields: [], createdAt: '', updatedAt: '', reviewRevision: 3 }
  it('permits only defined preparation and submission transitions', () => {
    expect(canTransition('mapping', 'ready_for_review')).toBe(true)
    expect(canTransition('ready_for_review', 'submitting')).toBe(true)
    expect(canTransition('confirmation_observed', 'submitting')).toBe(false)
    expect(() => transitionTask(task, 'submitting')).not.toThrow()
    expect(() => transitionTask(task, 'confirmation_observed')).toThrow('Invalid application task transition')
  })
  it('accepts one current per-application review revision only', () => {
    expect(approvalMatches(task, 3)).toBe(true)
    expect(approvalMatches(task, 2)).toBe(false)
    expect(approvalMatches({ ...task, state: 'submission_uncertain' }, 3)).toBe(false)
  })
})
