import type { CandidateProfile, DetectedField } from '../shared/domain'
import { normalizeQuestion } from '../shared/domain'

const mappings: Array<{ path: string; pattern: RegExp; get: (p: CandidateProfile) => string }> = [
  { path: 'personal.firstName', pattern: /\b(first|given) name\b/, get: p => p.personal.firstName },
  { path: 'personal.lastName', pattern: /\b(last|family|surname)\b/, get: p => p.personal.lastName },
  { path: 'personal.fullName', pattern: /\b(full|legal) name\b|^name$/, get: p => p.personal.fullName || [p.personal.firstName, p.personal.lastName].filter(Boolean).join(' ') },
  { path: 'personal.email', pattern: /\bemail\b/, get: p => p.personal.email },
  { path: 'personal.phone', pattern: /\b(phone|telephone|mobile)\b/, get: p => p.personal.phone },
  { path: 'personal.location', pattern: /\b(city|location|address)\b/, get: p => p.personal.location },
  { path: 'education.institution', pattern: /\b(university|college|school|institution)\b/, get: p => p.education.find(e => e.institution)?.institution ?? '' },
  { path: 'education.degree', pattern: /\b(degree|qualification)\b/, get: p => p.education.find(e => e.degree)?.degree ?? '' },
  { path: 'education.specialization', pattern: /\b(major|specialization|field of study)\b/, get: p => p.education.find(e => e.specialization)?.specialization ?? '' },
  { path: 'education.graduationDate', pattern: /\b(graduation|graduating|expected date)\b/, get: p => p.education.find(e => e.graduationDate)?.graduationDate ?? '' },
  { path: 'education.gpa', pattern: /\b(gpa|cgpa|grade point)\b/, get: p => p.education.find(e => e.gpa)?.gpa ?? '' },
  { path: 'skills', pattern: /\b(skills|technologies|programming languages)\b/, get: p => p.skills.join(', ') },
  { path: 'experience', pattern: /\b(experience|employment history|work history)\b/, get: p => p.experience.map(e => [e.title, e.company, e.responsibilities].filter(Boolean).join(' — ')).join('\n') },
  { path: 'projects', pattern: /\b(projects|portfolio)\b/, get: p => p.projects.map(project => [project.name, project.description, project.technologies].filter(Boolean).join(' — ')).join('\n') },
  { path: 'preferences.relocation', pattern: /\b(relocat|move for|willing to move)\b/, get: p => p.preferences.relocation },
  { path: 'preferences.availability', pattern: /\b(availability|start date|when can you start)\b/, get: p => p.preferences.availability },
]

export function mapField(field: DetectedField, profile: CandidateProfile): DetectedField {
  if (field.value.trim()) return { ...field, status: 'detected', reason: 'Existing page value preserved.' }
  const label = normalizeQuestion(`${field.label} ${field.normalizedLabel}`)
  for (const rule of mappings) {
    if (rule.pattern.test(label)) {
      const value = rule.get(profile)
      return value.trim() ? { ...field, mappedValue: value, profilePath: rule.path, confidence: 0.95, status: 'mapped' } : { ...field, reason: `Profile information missing: ${rule.path}`, status: 'needs_input' }
    }
  }
  return { ...field, reason: 'No confident profile mapping.', status: 'needs_input' }
}
export function mapFields(fields: DetectedField[], profile: CandidateProfile): DetectedField[] { return fields.map(field => mapField(field, profile)) }
