import { afterEach, describe, expect, it, vi } from 'vitest'
import { providerFor } from '../src/ai/providers'
import type { ProviderConfig } from '../src/shared/domain'

describe('AI provider abstraction', () => {
  it('keeps the mock provider deterministic and grounded in supplied context', async () => {
    const config: ProviderConfig = { id: 'mock', provider: 'mock', model: 'local-grounded-draft', apiKey: '', createdAt: '' }
    const draft = await providerFor(config).generate({ question: 'Why this role?', company: 'Example Co', jobTitle: 'Engineering Intern', jobDescription: '', profileFacts: ['TypeScript'] }, config)
    expect(draft.text).toContain('Engineering Intern at Example Co')
    expect(draft.text).toContain('TypeScript')
    expect(draft.warnings.length).toBeGreaterThan(0)
  })
  it('uses the current OpenAI Responses API and parses structured output text', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify({ output_text: 'Draft answer' }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const config: ProviderConfig = { id: 'oai', provider: 'openai', model: 'gpt-6-luna', apiKey: 'test-key', createdAt: '' }
    const result = await providerFor(config).generate({ question: 'Why this role?', company: 'Acme', jobTitle: 'Intern', jobDescription: 'Build tools.', profileFacts: ['TypeScript'] }, config)
    expect(result.text).toBe('Draft answer')
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.openai.com/v1/responses')
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({ model: 'gpt-6-luna', input: expect.stringContaining('TypeScript') })
  })
  it('handles Gemini and Claude response envelopes', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Gemini draft' }] } }] }), { status: 200 }))
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Gemini draft' }] } }] }), { status: 200 })).mockResolvedValueOnce(new Response(JSON.stringify({ content: [{ type: 'text', text: 'Claude draft' }] }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const request = { question: 'Why this role?', company: 'Acme', jobTitle: 'Intern', jobDescription: '', profileFacts: [] }
    const gemini: ProviderConfig = { id: 'g', provider: 'gemini', model: 'gemini-3.8-flash', apiKey: 'test', createdAt: '' }
    const claude: ProviderConfig = { id: 'c', provider: 'claude', model: 'claude-haiku-5-5', apiKey: 'test', createdAt: '' }
    expect((await providerFor(gemini).generate(request, gemini)).text).toBe('Gemini draft')
    expect((await providerFor(claude).generate(request, claude)).text).toBe('Claude draft')
  })
  afterEach(() => vi.unstubAllGlobals())
})
