export async function sendPageScan<TMessage, TResult>(
  tabId: number,
  message: TMessage,
  sendMessage: (tabId: number, message: TMessage) => Promise<TResult>,
  executeScript: (details: { target: { tabId: number }; files: string[] }) => Promise<unknown>,
): Promise<TResult> {
  try {
    return await sendMessage(tabId, message)
  } catch {
    await executeScript({ target: { tabId }, files: ['content.js'] })
    return sendMessage(tabId, message)
  }
}
