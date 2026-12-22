import type { AppSettings, ApplicationTask, CandidateProfile, ReusableAnswer } from '../shared/domain'
import { defaultProfile, defaultSettings, profileSchema } from '../shared/domain'

const keys = { profile: 'candidateProfile', knowledge: 'reusableAnswers', queue: 'applicationQueue', settings: 'appSettings' } as const
export async function getProfile(): Promise<CandidateProfile> {
  const stored: unknown = (await chrome.storage.local.get(keys.profile))[keys.profile]
  if (!stored) return defaultProfile
  const parsed = profileSchema.safeParse(stored)
  if (parsed.success) return parsed.data
  if (!stored || typeof stored !== 'object') return defaultProfile
  const old = stored as Record<string, unknown>
  const personal = { ...defaultProfile.personal, ...(old.personal && typeof old.personal === 'object' ? old.personal : {}) }
  const education = Array.isArray(old.education) ? old.education : old.education && typeof old.education === 'object' ? [old.education] : []
  const experience = Array.isArray(old.experience) ? old.experience : typeof old.experience === 'string' && old.experience.trim() ? [{ company: '', title: '', employmentType: '', startDate: '', endDate: '', responsibilities: old.experience }] : []
  const projects = Array.isArray(old.projects) ? old.projects : typeof old.projects === 'string' && old.projects.trim() ? [{ name: '', description: old.projects, technologies: '', url: '' }] : []
  const profile = profileSchema.parse({
    schemaVersion: 1, updatedAt: typeof old.updatedAt === 'string' ? old.updatedAt : new Date().toISOString(), personal,
    education: education.map(item => ({ id: crypto.randomUUID(), institution: '', degree: '', specialization: '', startDate: '', graduationDate: '', current: false, gpa: '', ...(item && typeof item === 'object' ? item : {}) })),
    skills: Array.isArray(old.skills) ? old.skills.filter((item): item is string => typeof item === 'string') : [],
    experience: experience.map(item => ({ id: crypto.randomUUID(), company: '', title: '', employmentType: '', startDate: '', endDate: '', responsibilities: '', ...(item && typeof item === 'object' ? item : {}) })),
    projects: projects.map(item => ({ id: crypto.randomUUID(), name: '', description: '', technologies: '', url: '', ...(item && typeof item === 'object' ? item : {}) })),
    resumes: Array.isArray(old.resumes) ? old.resumes.map(item => ({ id: crypto.randomUUID(), fileName: '', fileType: '', version: 'v1', targetRole: '', createdAt: new Date().toISOString(), ...(item && typeof item === 'object' ? item : {}) })) : [],
    preferences: { ...defaultProfile.preferences, ...(old.preferences && typeof old.preferences === 'object' ? old.preferences : {}) },
  })
  await saveProfile(profile)
  return profile
}
export async function saveProfile(profile: CandidateProfile): Promise<void> { await chrome.storage.local.set({ [keys.profile]: { ...profile, updatedAt: new Date().toISOString() } }) }
export async function getAnswers(): Promise<ReusableAnswer[]> { return ((await chrome.storage.local.get(keys.knowledge))[keys.knowledge] as ReusableAnswer[] | undefined) ?? [] }
export async function saveAnswers(answers: ReusableAnswer[]): Promise<void> { await chrome.storage.local.set({ [keys.knowledge]: answers }) }
export async function getQueue(): Promise<ApplicationTask[]> { return ((await chrome.storage.local.get(keys.queue))[keys.queue] as ApplicationTask[] | undefined) ?? [] }
export async function saveQueue(queue: ApplicationTask[]): Promise<void> { await chrome.storage.local.set({ [keys.queue]: queue }) }
export async function getSettings(): Promise<AppSettings> { return ((await chrome.storage.local.get(keys.settings))[keys.settings] as AppSettings | undefined) ?? defaultSettings }
export async function saveSettings(settings: AppSettings): Promise<void> { await chrome.storage.local.set({ [keys.settings]: settings }) }
export async function exportAll(): Promise<object> {
  const settings = await getSettings()
  return { schemaVersion: 1, exportedAt: new Date().toISOString(), profile: await getProfile(), answers: await getAnswers(), queue: await getQueue(), settings: { activeProviderId: settings.activeProviderId, reuseNonSensitiveAnswers: settings.reuseNonSensitiveAnswers, providers: settings.providerConfigs.map(({ id, provider, model, createdAt }) => ({ id, provider, model, createdAt, apiKeyConfigured: Boolean(settings.providerConfigs.find(config => config.id === id)?.apiKey) })) } }
}
export async function clearAll(): Promise<void> { await chrome.storage.local.remove(Object.values(keys)) }
