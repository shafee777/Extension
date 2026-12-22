import { describe, expect, it, vi } from 'vitest'
import { sendPageScan } from '../src/ui/page-messaging'

describe('page scan messaging', () => {
  it('reuses an existing content-script listener without injecting the bundle again', async () => {
    const sendMessage = vi.fn(async () => ({ ok: true, data: 'scanned' }))
    const executeScript = vi.fn(async () => undefined)

    await expect(sendPageScan(17, { type: 'SCAN' }, sendMessage, executeScript)).resolves.toEqual({ ok: true, data: 'scanned' })
    expect(sendMessage).toHaveBeenCalledTimes(1)
    expect(executeScript).not.toHaveBeenCalled()
  })

  it('injects the content script only when the first message has no receiver', async () => {
    const sendMessage = vi.fn()
      .mockRejectedValueOnce(new Error('Could not establish connection. Receiving end does not exist.'))
      .mockResolvedValueOnce({ ok: true, data: 'scanned' })
    const executeScript = vi.fn(async () => undefined)

    await expect(sendPageScan(17, { type: 'SCAN' }, sendMessage, executeScript)).resolves.toEqual({ ok: true, data: 'scanned' })
    expect(sendMessage).toHaveBeenCalledTimes(2)
    expect(executeScript).toHaveBeenCalledWith({ target: { tabId: 17 }, files: ['content.js'] })
  })
})
