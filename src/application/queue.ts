import type { ApplicationTask, TaskState } from '../shared/domain'

const transitions: Record<TaskState, TaskState[]> = {
  queued: ['detecting', 'paused', 'cancelled'], detecting: ['extracting', 'needs_user', 'paused', 'cancelled'], extracting: ['mapping', 'needs_user', 'paused', 'cancelled'],
  mapping: ['knowledge_lookup', 'generating', 'filling', 'validating', 'ready_for_review', 'needs_user', 'paused', 'cancelled'],
  knowledge_lookup: ['generating', 'filling', 'validating', 'needs_user', 'paused', 'cancelled'], generating: ['filling', 'needs_user', 'paused', 'cancelled'],
  filling: ['validating', 'needs_user', 'paused', 'cancelled'], validating: ['ready_for_review', 'mapping', 'needs_user', 'paused', 'cancelled'],
  ready_for_review: ['mapping', 'submitting', 'cancelled'], needs_user: ['queued', 'mapping', 'paused', 'cancelled'], paused: ['queued', 'mapping', 'needs_user', 'cancelled'],
  cancelled: [], submitting: ['confirmation_observed', 'submission_uncertain', 'submission_failed', 'needs_user'], confirmation_observed: [], submission_uncertain: ['confirmation_observed', 'needs_user'], submission_failed: [],
}
export function canTransition(from: TaskState, to: TaskState): boolean { return transitions[from].includes(to) }
export function transitionTask(task: ApplicationTask, next: TaskState, message?: string): ApplicationTask {
  if (!canTransition(task.state, next)) throw new Error(`Invalid application task transition: ${task.state} → ${next}`)
  return { ...task, state: next, message, updatedAt: new Date().toISOString(), reviewRevision: next === 'mapping' ? task.reviewRevision + 1 : task.reviewRevision, approvedRevision: undefined }
}
export function approvalMatches(task: ApplicationTask, revision: number): boolean {
  return task.state === 'ready_for_review' && task.reviewRevision === revision && task.approvedRevision === undefined
}
export function rejectSubmissionPreflight(task: ApplicationTask, message: string): ApplicationTask {
  const rejected = transitionTask(task, 'needs_user', message)
  return { ...rejected, reviewRevision: task.reviewRevision + 1, approvedRevision: undefined }
}
export function safeToRetryPreparation(state: TaskState): boolean { return ['needs_user', 'paused', 'mapping'].includes(state) }

export function recoverInterruptedTasks(tasks: ApplicationTask[]): { tasks: ApplicationTask[]; changed: boolean } {
  let changed = false
  const recovered = tasks.map(task => {
    if (task.state === 'submitting') {
      changed = true
      return { ...task, state: 'submission_uncertain' as const, outcome: 'The extension restarted during submission. Check the website before retrying.' }
    }
    if (['detecting', 'extracting', 'mapping', 'knowledge_lookup', 'generating', 'filling', 'validating'].includes(task.state)) {
      changed = true
      return { ...task, state: 'needs_user' as const, message: 'Preparation was interrupted. Re-scan this tab to safely resume.' }
    }
    return task
  })
  return { tasks: recovered, changed }
}
