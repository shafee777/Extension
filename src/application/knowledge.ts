import type { ReusableAnswer } from '../shared/domain'
import { normalizeQuestion } from '../shared/domain'

function similarity(a: string, b: string): number {
  const clean = (value: string) => normalizeQuestion(value).replace(/relocating|relocation|relocated/g, 'relocate').replace(/open to/g, 'willing').split(' ').filter(w => w.length > 2 && !['would', 'could', 'should', 'this', 'that', 'for', 'the', 'are', 'you', 'your', 'position', 'role'].includes(w))
  const x = new Set(clean(a))
  const y = new Set(clean(b))
  if (!x.size || !y.size) return 0
  const overlap = [...x].filter(word => y.has(word)).length
  return (2 * overlap) / (x.size + y.size)
}
export function findReusableAnswer(question: string, answers: ReusableAnswer[], reuseNonSensitive = true, now = Date.now()): ReusableAnswer | undefined {
  const normalized = normalizeQuestion(question)
  const ranked = answers.filter(a => reuseNonSensitive && !a.sensitive && a.userConfirmed && a.reuseEnabled && (!a.expiresAt || Date.parse(a.expiresAt) > now))
    .map(a => ({ answer: a, score: a.normalizedQuestion === normalized ? 1 : similarity(question, a.originalQuestion) }))
    .filter(({ score }) => score >= 0.72).sort((a, b) => b.score - a.score)
  return ranked[0]?.answer
}
export function classifyQuestion(question: string): ReusableAnswer['category'] {
  const q = normalizeQuestion(question)
  if (/work authorization|sponsorship|visa|disability|veteran|demographic/.test(q)) return 'work_authorization'
  if (/relocat|move/.test(q)) return 'relocation'
  if (/availability|start date|notice period|when can you start|when are you available/.test(q)) return 'availability'
  if (/degree|university|education|graduat/.test(q)) return 'education'
  if (/experience|employment|employer|company worked/.test(q)) return 'employment'
  if (/why\b.*\b(role|position|company|team|job|organization)\b|interested in .* (role|position|company|team)|tell us why|motivation/.test(q)) return 'other'
  if (/preferred location|preference/.test(q)) return 'preferences'
  return 'personal'
}
