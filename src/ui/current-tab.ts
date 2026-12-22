import type { ApplicationTask } from '../shared/domain'

export interface CurrentTabIdentity {
  id?: number
  url?: string
}

/** Only show preparation data when it belongs to the exact active tab URL. */
export function taskForCurrentTab(queue: ApplicationTask[], tab: CurrentTabIdentity | null): ApplicationTask | undefined {
  if (tab?.id === undefined || !tab.url) return undefined
  return queue.find(task => task.tabId === tab.id && task.url === tab.url && task.state !== 'cancelled')
}
