import type { ATSAdapter, PageContext } from './contracts'
import { greenhouseAdapter } from './greenhouse'

export interface ATSResolution { ats: string; supported: boolean; adapter?: ATSAdapter; evidence: string[] }
export const atsAdapters: readonly ATSAdapter[] = [greenhouseAdapter]
export function detectATS(context: PageContext, signatures: string): ATSResolution {
  for (const adapter of atsAdapters) {
    const result = adapter.detect(context)
    if (result.detected) return { ats: adapter.name, supported: true, adapter, evidence: result.evidence }
  }
  const host = new URL(context.url).hostname.toLowerCase()
  const target = [
    { name: 'Lever', matches: /(^|\.)lever\.co$/.test(host) || /lever-job-board/i.test(signatures) },
    { name: 'Workday', matches: /(^|\.)myworkdayjobs\.com$/.test(host) || /(^|\.)workday\.com$/.test(host) || /workday-application/i.test(signatures) },
    { name: 'SmartRecruiters', matches: /(^|\.)smartrecruiters\.com$/.test(host) || /smartrecruiters/i.test(signatures) },
    { name: 'Ashby', matches: /(^|\.)ashbyhq\.com$/.test(host) || /ashby-application-form/i.test(signatures) },
  ].find(item => item.matches)
  return target ? { ats: target.name, supported: false, evidence: [`Recognized ${target.name} signature; universal fallback selected.`] } : { ats: 'Unknown/custom', supported: false, evidence: ['No supported ATS signature matched.'] }
}
