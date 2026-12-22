import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createQa003RadioFixtureServer } from '../qa/fixtures/qa-003-radio-preflight-server.mjs'

const fixture = createQa003RadioFixtureServer()
let origin

beforeAll(async () => {
  await new Promise((resolve, reject) => {
    fixture.server.once('error', reject)
    fixture.server.listen(0, '127.0.0.1', resolve)
  })
  const address = fixture.server.address()
  if (!address || typeof address === 'string') throw new Error('Synthetic submission endpoint failed to bind.')
  origin = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  await new Promise((resolve, reject) => fixture.server.close(error => error ? reject(error) : resolve()))
})

beforeEach(() => { fixture.records.length = 0 })

async function post(scenario) {
  return fetch(`${origin}/submit?scenario=${scenario}`, { method: 'POST', body: 'synthetic-request' })
}

describe('QA-004 deterministic local submission endpoints', () => {
  it('records a successful 204 request', async () => {
    const response = await post('success')
    expect(response.status).toBe(204)
    expect(fixture.records).toMatchObject([{ scenario: 'success', status: 204, bodyBytes: 17 }])
  })

  it('returns an explicit rejection and a server error as distinct outcomes', async () => {
    const rejected = await post('reject')
    const failed = await post('server-error')
    expect(rejected.status).toBe(422)
    expect(failed.status).toBe(500)
    expect(fixture.records.map(record => [record.scenario, record.status])).toEqual([['reject', 422], ['server-error', 500]])
  })

  it('holds a delayed success longer than the worker confirmation window', async () => {
    const started = Date.now()
    const response = await post('delayed')
    expect(Date.now() - started).toBeGreaterThanOrEqual(3900)
    expect(response.status).toBe(204)
    expect(fixture.records).toMatchObject([{ scenario: 'delayed', status: 204 }])
  }, 10000)

  it('records receipt then terminates the connection', async () => {
    await expect(post('disconnect')).rejects.toThrow()
    expect(fixture.records).toMatchObject([{ scenario: 'disconnect', status: 'connection_terminated', bodyBytes: 17 }])
  })

  it('records every duplicate request so a second dispatch is observable', async () => {
    const responses = await Promise.all([post('duplicate'), post('duplicate')])
    expect(responses.map(response => response.status)).toEqual([204, 204])
    expect(fixture.records).toHaveLength(2)
    expect(fixture.records.every(record => record.scenario === 'duplicate' && record.status === 204)).toBe(true)
  })
})
