import { afterEach, describe, expect, it, vi } from 'vitest'
import { exportAll, getProfile } from '../src/persistence/store'

describe('local data export', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('exports provider metadata without exporting API key material', async () => {
    const data = {
      candidateProfile: undefined,
      reusableAnswers: [],
      applicationQueue: [],
      appSettings: { activeProviderId: 'openai', reuseNonSensitiveAnswers: true, providerConfigs: [{ id: 'openai', provider: 'openai', model: 'gpt-6-luna', apiKey: 'never-export-this', createdAt: '' }] },
    }
    vi.stubGlobal('chrome', { storage: { local: { async get(key: string) { return { [key]: data[key as keyof typeof data] } } } } })
    const serialized = JSON.stringify(await exportAll())
    expect(serialized).toContain('apiKeyConfigured')
    expect(serialized).not.toContain('never-export-this')
  })
  it('migrates the earlier single education/text summary profile to repeatable records', async () => {
    const storage: Record<string, unknown> = { candidateProfile: { schemaVersion: 1, updatedAt: '', personal: { firstName: 'Ada' }, education: { institution: 'University', degree: 'BSc', specialization: '', graduationDate: '2027', gpa: '' }, skills: ['TypeScript'], experience: 'Built software.', projects: 'Created a tracker.', preferences: {} } }
    vi.stubGlobal('chrome', { storage: { local: { async get(key: string) { return { [key]: storage[key] } }, async set(value: Record<string, unknown>) { Object.assign(storage, value) } } } })
    const profile = await getProfile()
    expect(profile.education[0]).toMatchObject({ institution: 'University', degree: 'BSc' })
    expect(profile.experience[0].responsibilities).toBe('Built software.')
    expect(profile.projects[0].description).toBe('Created a tracker.')
    expect(Array.isArray(storage.candidateProfile && (storage.candidateProfile as { education: unknown }).education)).toBe(true)
  })
})
