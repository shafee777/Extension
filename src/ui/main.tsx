import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { defaultProfile, defaultSettings, id, normalizeQuestion, type AppSettings, type ApplicationTask, type CandidateProfile, type DetectedField, type ProviderConfig, type ReusableAnswer, type TaskState } from '../shared/domain'
import { classifyQuestion, findReusableAnswer } from '../application/knowledge'
import { mapFields } from '../application/mapping'
import { canTransition, transitionTask } from '../application/queue'
import { clearAll, exportAll, getAnswers, getProfile, getQueue, getSettings, saveAnswers, saveProfile, saveQueue, saveSettings } from '../persistence/store'
import type { PageScan } from '../automation/dom'
import { taskForCurrentTab } from './current-tab'
import { sendPageScan } from './page-messaging'
import './style.css'

type Section = 'application' | 'queue' | 'profile' | 'knowledge' | 'providers' | 'settings'
function App() {
  const [section, setSection] = useState<Section>('application')
  const [profile, setProfile] = useState<CandidateProfile>(defaultProfile)
  const [answers, setAnswers] = useState<ReusableAnswer[]>([])
  const [queue, setQueue] = useState<ApplicationTask[]>([])
  const [settings, setSettings] = useState<AppSettings>(defaultSettings)
  const [tab, setTab] = useState<chrome.tabs.Tab | null>(null)
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [answerSearch, setAnswerSearch] = useState('')
  const [providerDraft, setProviderDraft] = useState<ProviderConfig>({ id: '', provider: 'openai', model: 'gpt-6-luna', apiKey: '', createdAt: new Date().toISOString() })
  const currentTask = taskForCurrentTab(queue, tab)

  async function reload() {
    const [p, a, q, s, [active]] = await Promise.all([getProfile(), getAnswers(), getQueue(), getSettings(), chrome.tabs.query({ active: true, currentWindow: true })])
    setProfile(p); setAnswers(a); setQueue(q); setSettings(s); setTab(active ?? null)
  }
  useEffect(() => {
    void reload()
    const refresh = () => { void reload() }
    chrome.storage.onChanged.addListener(refresh)
    chrome.tabs.onActivated.addListener(refresh)
    chrome.tabs.onUpdated.addListener(refresh)
    chrome.tabs.onRemoved.addListener(refresh)
    chrome.windows.onFocusChanged.addListener(refresh)
    return () => {
      chrome.storage.onChanged.removeListener(refresh)
      chrome.tabs.onActivated.removeListener(refresh)
      chrome.tabs.onUpdated.removeListener(refresh)
      chrome.tabs.onRemoved.removeListener(refresh)
      chrome.windows.onFocusChanged.removeListener(refresh)
    }
  }, [])
  const activeConfig = useMemo(() => settings.providerConfigs.find(c => c.id === settings.activeProviderId) ?? settings.providerConfigs[0], [settings])

  function notify(text: string) { setNotice(text); window.setTimeout(() => setNotice(''), 5000) }
  async function updateQueue(next: ApplicationTask[]) { setQueue(next); await saveQueue(next) }
  async function transitionQueuedTask(taskId: string, nextState: TaskState, message?: string) {
    try {
      if (nextState === 'cancelled') {
        const response = await chrome.runtime.sendMessage({ type: 'CANCEL_APPLICATION_TASK', taskId }) as { ok: boolean; error?: string }
        if (!response?.ok) throw new Error(response.error || 'The application task could not be cancelled.')
        await reload()
        return
      }
      const currentQueue = await getQueue()
      const currentTask = currentQueue.find(task => task.id === taskId)
      if (!currentTask) { notify('This application task is no longer in the queue.'); return }
      const updatedTask = transitionTask(currentTask, nextState, message)
      const nextQueue = currentQueue.map(task => task.id === taskId ? updatedTask : task)
      await saveQueue(nextQueue)
      setQueue(nextQueue)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'The application queue could not be updated.')
    }
  }
  async function openQueuedTask(task: ApplicationTask) {
    try {
      await chrome.tabs.update(task.tabId, { active: true })
      setSection('application')
      await reload()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'The application tab could not be opened.')
    }
  }
  async function startScan() {
    if (!tab?.id || !tab.url || !/^https?:/.test(tab.url)) return notify('Open an HTTP or HTTPS job application page first.')
    if (queue.some(task => task.tabId === tab.id && task.state === 'submission_uncertain')) return notify('A previous submission has an uncertain outcome. Check that application first, then use its recovery action before starting another task.')
    setBusy('Requesting page access…')
    try {
      const url = new URL(tab.url); const granted = await chrome.permissions.request({ origins: [`${url.protocol}//${url.hostname}/*`] })
      if (!granted) { notify('Site access was not granted.'); return }
      const response = await sendPageScan(tab.id, { type: 'SCAN' }, (tabId, message) => chrome.tabs.sendMessage(tabId, message), details => chrome.scripting.executeScript(details)) as { ok: boolean; data?: PageScan }
      if (!response?.ok || !response.data) throw new Error('The page could not be inspected. Reload the page and try again.')
      const scan = response.data
      if (!scan.relevant) { notify('No application form was detected on this page.'); return }
      const task: ApplicationTask = { id: id(), tabId: tab.id, url: tab.url, company: scan.company, title: scan.title, jobDescription: scan.jobDescription, ats: scan.ats, engine: scan.engine, state: 'mapping', fields: mapFields(scan.fields, profile), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), reviewRevision: 1, message: scan.warning }
      const next = [task, ...queue.filter(t => t.tabId !== tab.id || ['confirmation_observed', 'submission_failed', 'submission_uncertain', 'cancelled'].includes(t.state) || Boolean(t.submissionAttemptId))]
      await updateQueue(next); notify(`Detected ${scan.fields.length} fields using ${scan.engine}.`)
    } catch (error) { notify(error instanceof Error ? error.message : 'Page scan failed.') }
    finally { setBusy('') }
  }
  async function fillAndValidate(task: ApplicationTask) {
    if (!task.tabId) return
    setBusy('Filling and validating…')
    try {
      const values = task.fields.filter(f => f.mappedValue !== undefined).map(f => ({ elementRef: f.elementRef, value: f.mappedValue!, replace: true }))
      const result = await chrome.tabs.sendMessage(task.tabId, { type: 'FILL', values }) as { ok: boolean; data?: { filled: string[]; skipped: string[]; failed: string[] } }
      const scanned = await chrome.tabs.sendMessage(task.tabId, { type: 'SCAN' }) as { ok: boolean; data?: PageScan }
      const validation = await chrome.tabs.sendMessage(task.tabId, { type: 'VALIDATE' }) as { ok: boolean; data?: { valid: boolean; issues: string[] } }
      if (!result?.ok || !result.data || !scanned?.ok || !scanned.data || !validation?.ok || !validation.data) throw new Error('Page interaction failed; rescan this application.')
      const fillResult = result.data
      const liveFields = new Map(scanned.data.fields.map(f => [f.elementRef, f]))
      const selectedResume = profile.resumes.find(resume => resume.id === task.selectedResumeId)
      const wrongResume = selectedResume && task.fields.some(f => f.fieldType === 'file' && liveFields.get(f.elementRef)?.value && liveFields.get(f.elementRef)?.value !== selectedResume.fileName)
      const proposalApplied = (field: DetectedField) => {
        if (field.mappedValue === undefined) return true
        const live = liveFields.get(field.elementRef)
        if (!live) return false
        if (field.fieldType === 'checkbox') {
          const desired = ['yes', 'true', '1', 'checked'].includes(field.mappedValue.trim().toLowerCase()) ? true : ['no', 'false', '0', 'unchecked'].includes(field.mappedValue.trim().toLowerCase()) ? false : undefined
          return desired !== undefined && live.checked === desired
        }
        if (field.fieldType === 'radio') return live.checked === true && (live.value.trim().toLowerCase() === field.mappedValue.trim().toLowerCase() || field.label.trim().toLowerCase() === field.mappedValue.trim().toLowerCase())
        return live.value === field.mappedValue
      }
      const proposalsApplied = task.fields.every(proposalApplied) && (result.data?.failed.length ?? 0) === 0
      const fields = task.fields.map(f => {
        const live = liveFields.get(f.elementRef)
        return { ...f, value: live?.value ?? f.value, ...(live?.checked === undefined ? {} : { checked: live.checked }), ...(f.mappedValue !== undefined && proposalApplied(f) ? { status: 'filled' as const } : {}) }
      })
      const valid = validation.data.valid && !wrongResume && proposalsApplied
      const updated: ApplicationTask = { ...task, fields, state: valid ? 'ready_for_review' : 'needs_user', reviewRevision: task.reviewRevision + 1, approvedRevision: undefined, updatedAt: new Date().toISOString(), message: wrongResume ? `The selected file does not match ${selectedResume.fileName}. Choose the intended resume in the website's file picker.` : !proposalsApplied ? `Some proposed values were not confirmed in the page. Check the answers and try again. ${fillResult?.failed.length ? `${fillResult.failed.length} value(s) could not be applied.` : ''}`.trim() : validation.data.valid ? `${fillResult?.filled.length ?? 0} values applied and read back. Review every answer before submission.` : `Required or invalid fields: ${validation.data.issues.join(', ')}` }
      await updateQueue(queue.map(t => t.id === task.id ? updated : t)); notify(updated.message!)
    } catch (error) { notify(error instanceof Error ? error.message : 'Fill failed.') }
    finally { setBusy('') }
  }
  function editField(task: ApplicationTask, fieldId: string, value: string) {
    void updateQueue(queue.map(t => t.id === task.id ? { ...t, fields: t.fields.map(f => f.id === fieldId ? { ...f, mappedValue: value, status: 'mapped' } : f), state: 'mapping', reviewRevision: t.reviewRevision + 1, approvedRevision: undefined, updatedAt: new Date().toISOString() } : t))
  }
  async function generateDraft(task: ApplicationTask, field: DetectedField) {
    if (!activeConfig) return notify('Choose an AI provider first.')
    if (!window.confirm(`Send this question, job context, and relevant profile facts to ${activeConfig.provider} (${activeConfig.model}) to draft an answer?`)) return
    setBusy('Generating a draft…')
    try {
      const facts = [...profile.education.map(e => [e.degree, e.specialization, e.institution].filter(Boolean).join(' ')), ...profile.skills, ...profile.experience.map(e => [e.title, e.company, e.responsibilities].filter(Boolean).join(' ')), ...profile.projects.map(project => [project.name, project.description, project.technologies].filter(Boolean).join(' '))].filter(Boolean).map(fact => fact.slice(0, 1500)).slice(0, 20)
      const result = await chrome.runtime.sendMessage({ type: 'GENERATE_DRAFT', question: field.label, company: task.company, jobTitle: task.title, jobDescription: task.jobDescription ?? '', profileFacts: facts }) as { ok: boolean; error?: string; draft?: { text: string } }
      if (!result.ok || !result.draft) throw new Error(result.error || 'Provider did not return a draft.')
      editField(task, field.id, result.draft.text); notify('AI draft added. Review and verify every claim.')
    } catch (error) { notify(error instanceof Error ? error.message : 'AI generation failed.') }
    finally { setBusy('') }
  }
  async function lookupAnswer(task: ApplicationTask, field: DetectedField) {
    const category = classifyQuestion(field.label); const sensitive = category === 'work_authorization'
    if (sensitive) { notify('This answer can change and is sensitive. Enter and confirm it for this application; saved answers are not auto-reused.'); return }
    if (category === 'other') { notify('This is job-specific. Draft a fresh answer with AI for the current role instead of reusing another application answer.'); return }
    const match = findReusableAnswer(field.label, answers, settings.reuseNonSensitiveAnswers)
    if (match && !sensitive) { editField(task, field.id, match.answer); notify(`Suggested saved answer: “${match.originalQuestion}”. Review it before filling.`); return }
    notify(sensitive ? 'Sensitive answers require you to enter and confirm a current response.' : 'No confirmed reusable answer matched this question.')
  }
  async function approve(task: ApplicationTask) {
    if (!window.confirm(`Submit this application to ${task.company || new URL(task.url).hostname}? This approval applies only to this reviewed application.`)) return
    setBusy('Submitting after approval…')
    try {
      const response = await chrome.runtime.sendMessage({ type: 'APPROVE_AND_SUBMIT', taskId: task.id, tabId: task.tabId, reviewRevision: task.reviewRevision }) as { ok: boolean; error?: string; task?: ApplicationTask }
      if (!response.ok || !response.task) throw new Error(response.error || 'Submission failed.')
      await updateQueue(queue.map(t => t.id === task.id ? response.task! : t)); notify(response.task.outcome || response.task.state)
    } catch (error) { notify(error instanceof Error ? error.message : 'Submission failed.') }
    finally { setBusy('') }
  }
  async function recoverUncertainSubmission(task: ApplicationTask) {
    if (!task.submissionAttemptId || task.approvedRevision === undefined) return notify('This task is missing its submission attempt record. Keep it blocked and inspect the website manually.')
    if (!window.confirm('I checked the application website and confirmed that this specific submission was not received. Continuing will require a fresh review and a new explicit approval; it will not submit now. Confirm only if you verified the earlier attempt was not submitted.')) return
    setBusy('Recording your recovery decision…')
    try {
      const response = await chrome.runtime.sendMessage({ type: 'CONFIRM_UNCERTAIN_NOT_SUBMITTED', taskId: task.id, tabId: task.tabId, submissionAttemptId: task.submissionAttemptId, reviewRevision: task.approvedRevision }) as { ok: boolean; error?: string; task?: ApplicationTask }
      if (!response?.ok || !response.task) throw new Error(response?.error || 'The uncertain submission could not be reopened.')
      const currentQueue = await getQueue()
      await updateQueue(currentQueue.map(item => item.id === task.id ? response.task! : item))
      notify('Recovery recorded. Review the application again before another approval.')
    } catch (error) { notify(error instanceof Error ? error.message : 'Submission recovery failed.') }
    finally { setBusy('') }
  }
  async function saveProvider() {
    if (providerDraft.provider !== 'mock' && !providerDraft.apiKey.trim()) return notify('Enter an API key for this provider.')
    const providerOrigin = providerDraft.provider === 'openai' ? 'https://api.openai.com/*' : providerDraft.provider === 'gemini' ? 'https://generativelanguage.googleapis.com/*' : providerDraft.provider === 'claude' ? 'https://api.anthropic.com/*' : ''
    if (providerOrigin && !await chrome.permissions.request({ origins: [providerOrigin] })) return notify('Provider access was not granted; configuration was not saved.')
    const saved = { ...providerDraft, id: providerDraft.id || id(), createdAt: new Date().toISOString() }
    const next = { ...settings, providerConfigs: [...settings.providerConfigs.filter(c => c.id !== saved.id), saved] }
      await saveSettings(next); setSettings(next); setProviderDraft({ id: '', provider: 'openai', model: 'gpt-6-luna', apiKey: '', createdAt: new Date().toISOString() }); notify('Provider configuration saved locally.')
  }
  async function testProvider(config: ProviderConfig) {
    if (!window.confirm(`Send a minimal connection test to ${config.provider}? The provider may count this against your API usage.`)) return
    setBusy('Testing provider…'); try { const result = await chrome.runtime.sendMessage({ type: 'TEST_PROVIDER', configId: config.id }) as { ok: boolean; error?: string }; if (!result.ok) throw new Error(result.error || 'Provider test failed.'); notify('Provider test succeeded.') } catch (e) { notify(e instanceof Error ? e.message : 'Provider test failed.') } finally { setBusy('') }
  }
  async function saveAnswer(answer: ReusableAnswer) { const next = [...answers.filter(a => a.id !== answer.id), answer]; setAnswers(next); await saveAnswers(next) }
  async function exportData() { const blob = new Blob([JSON.stringify(await exportAll(), null, 2)], { type: 'application/json' }); const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'intern-tracker-apply-export.json'; link.click(); URL.revokeObjectURL(link.href) }

  return <div className="app-shell">
    <header className="topbar"><div className="brand"><div className="mark">IT</div><div><strong>Apply</strong><small>Intern Tracker</small></div></div><button className="icon-button" title="Export local data" onClick={() => void exportData()}>⇩</button></header>
    <nav className="nav">{([['application', 'Application'], ['queue', `Queue ${queue.length ? `(${queue.length})` : ''}`], ['profile', 'Profile'], ['knowledge', 'Answers'], ['providers', 'AI'], ['settings', 'Settings']] as Array<[Section, string]>).map(([key, label]) => <button className={section === key ? 'active' : ''} key={key} onClick={() => setSection(key)}>{label}</button>)}</nav>
    {notice && <div role="status" className="notice">{notice}<button onClick={() => setNotice('')}>×</button></div>}
    {busy && <div className="busy">{busy}</div>}
    <main>
      {section === 'application' && <>
        <section className="hero"><div className="eyebrow">CURRENT TAB</div><h1>{tab?.title || 'No active page'}</h1><p className="muted url">{tab?.url || 'Open a job application page in this tab.'}</p><div className="row"><span className="pill">{currentTask ? currentTask.ats : tab?.url && /apply|application|career|jobs?/i.test(`${tab.url} ${tab.title}`) ? 'Potential application page' : 'Ready to scan'}</span><button className="primary" disabled={!!busy || !tab?.url} onClick={() => void startScan()}>Scan application</button></div></section>
        {currentTask ? <TaskCard task={currentTask} resumes={profile.resumes} onSelectResume={resumeId => void updateQueue(queue.map(t => t.id === currentTask.id ? { ...t, selectedResumeId: resumeId, reviewRevision: t.reviewRevision + 1, state: 'mapping' } : t))} onEdit={editField} onFill={() => void fillAndValidate(currentTask)} onDraft={field => void generateDraft(currentTask, field)} onLookup={field => void lookupAnswer(currentTask, field)} onApprove={() => void approve(currentTask)} onRecoverUncertain={() => void recoverUncertainSubmission(currentTask)} onSaveAnswer={async field => {
          if (!field.mappedValue?.trim()) return notify('Enter an answer first.')
          const category = classifyQuestion(field.label); const sensitive = category === 'work_authorization'
          if (sensitive && !window.confirm('This may be sensitive or change over time. Save locally and enable reuse for this answer?')) return
          const now = new Date().toISOString()
          await saveAnswer({ id: id(), originalQuestion: field.label, normalizedQuestion: normalizeQuestion(field.label), category, answer: field.mappedValue, userConfirmed: true, reuseEnabled: !sensitive, sensitive, sourceApplication: currentTask.company, createdAt: now, updatedAt: now, lastConfirmedAt: now, history: [{ answer: field.mappedValue, updatedAt: now }] })
          notify('Confirmed answer saved.')
        }} /> : <Empty title="Start with the application page" text="Site access is requested only after you choose Scan application. Scanning never submits the form." />}
      </>}
      {section === 'queue' && <><PageHeader title="Application queue" text="Preparation tasks persist locally. Queue actions never grant submission approval." />{queue.length ? queue.map(task => <TaskSummary key={task.id} task={task} onOpen={() => void openQueuedTask(task)} onCancel={() => void transitionQueuedTask(task.id, 'cancelled')} onPause={() => void transitionQueuedTask(task.id, 'paused', 'Preparation paused by you.')} onResume={() => void transitionQueuedTask(task.id, 'mapping', 'Resume this task by reviewing the current application tab.')} />) : <Empty title="Queue is empty" text="Scan an application to create a preparation task." />}</>}
      {section === 'profile' && <><PageHeader title="Candidate profile" text="Only enter facts you can verify. These stay in this browser until you export or connect a future API."/><ProfileForm value={profile} onSave={async next => { setProfile(next); await saveProfile(next); notify('Profile saved.') }} /></>}
      {section === 'knowledge' && <><PageHeader title="Reusable answers" text="Review and control every saved answer. Sensitive answers are never automatically reused."/><input className="search" value={answerSearch} onChange={e => setAnswerSearch(e.target.value)} placeholder="Search questions and answers" aria-label="Search saved answers"/>{answers.filter(a => `${a.originalQuestion} ${a.answer}`.toLowerCase().includes(answerSearch.toLowerCase())).map(answer => <KnowledgeCard key={answer.id} answer={answer} onSave={saveAnswer} onDelete={async () => { const next = answers.filter(a => a.id !== answer.id); setAnswers(next); await saveAnswers(next) }}/>) }{!answers.length && <Empty title="No saved answers" text="Confirm a response during application preparation to add reusable knowledge."/>}</>}
      {section === 'providers' && <><PageHeader title="AI providers" text="One provider is active at a time. API keys are stored in local Chrome extension storage and are not sent to job sites."/><div className="privacy-callout">Chrome local storage is not encrypted by this extension. Use a key with appropriate provider-side limits and remove it when no longer needed.</div>{settings.providerConfigs.map(config => <article className="provider-card" key={config.id}><div className="row spread"><div><strong>{config.provider}</strong><div className="muted">{config.model}</div></div><span className={settings.activeProviderId === config.id ? 'pill success' : 'pill'}>{settings.activeProviderId === config.id ? 'Active' : 'Saved'}</span></div><div className="row actions"><button className="secondary" onClick={() => { void saveSettings({ ...settings, activeProviderId: config.id }); setSettings({ ...settings, activeProviderId: config.id }) }}>Set active</button><button className="secondary" onClick={() => void testProvider(config)}>Test connection</button>{config.provider !== 'mock' && <button className="text danger" onClick={async () => { const next = settings.providerConfigs.filter(c => c.id !== config.id); const updated = { ...settings, providerConfigs: next, activeProviderId: settings.activeProviderId === config.id ? 'mock' : settings.activeProviderId }; if (!next.some(c => c.id === 'mock')) updated.providerConfigs.unshift(defaultSettings.providerConfigs[0]); await saveSettings(updated); setSettings(updated) }}>Remove</button>}</div></article>)}<article className="panel"><h2>Add provider</h2><div className="form-grid"><label>Provider<select value={providerDraft.provider} onChange={e => setProviderDraft({ ...providerDraft, provider: e.target.value as ProviderConfig['provider'], model: e.target.value === 'gemini' ? 'gemini-3.8-flash' : e.target.value === 'claude' ? 'claude-haiku-5-5' : 'gpt-6-luna' })}><option value="openai">OpenAI</option><option value="gemini">Google Gemini</option><option value="claude">Anthropic Claude</option><option value="mock">Local mock</option></select></label><label>Model<input value={providerDraft.model} onChange={e => setProviderDraft({ ...providerDraft, model: e.target.value })}/></label><label className="wide">API key<input type="password" autoComplete="off" value={providerDraft.apiKey} onChange={e => setProviderDraft({ ...providerDraft, apiKey: e.target.value })} placeholder="Stored locally in this browser"/></label></div><button className="primary" onClick={() => void saveProvider()}>Save provider</button></article></>}
      {section === 'settings' && <><PageHeader title="Settings & data" text="Manage local retention and export or delete all extension data."/><label className="switch setting-row"><div><strong>Suggest confirmed non-sensitive answers</strong><p className="muted">Suggestions still require review. Sensitive answers are excluded.</p></div><input type="checkbox" checked={settings.reuseNonSensitiveAnswers} onChange={e => { const next = { ...settings, reuseNonSensitiveAnswers: e.target.checked }; setSettings(next); void saveSettings(next) }}/></label><button className="secondary" onClick={() => void exportData()}>Export profile, answers, queue, and settings</button><button className="danger-button" onClick={async () => { if (!window.confirm('Delete all profile, knowledge, queue, and provider settings from this browser?')) return; await clearAll(); await reload(); notify('Local extension data deleted.') }}>Delete all local data</button></>}
    </main>
    <footer><span>Preparation is local · Submission is always your choice</span><button className="text" onClick={() => { if (chrome.sidePanel?.open && tab?.windowId !== undefined) void chrome.sidePanel.open({ windowId: tab.windowId }) }}>Open side panel ↗</button></footer>
  </div>
}

function PageHeader({ title, text }: { title: string; text: string }) { return <div className="page-header"><h1>{title}</h1><p className="muted">{text}</p></div> }
function Empty({ title, text }: { title: string; text: string }) { return <div className="empty"><div className="empty-icon">✳</div><strong>{title}</strong><p>{text}</p></div> }
function KnowledgeCard({ answer, onSave, onDelete }: { answer: ReusableAnswer; onSave: (answer: ReusableAnswer) => Promise<void>; onDelete: () => void }) {
  const [question, setQuestion] = useState(answer.originalQuestion)
  const [text, setText] = useState(answer.answer)
  useEffect(() => { setQuestion(answer.originalQuestion); setText(answer.answer) }, [answer.id, answer.updatedAt, answer.originalQuestion, answer.answer])
  async function commit() {
    if (question === answer.originalQuestion && text === answer.answer) return
    const category = classifyQuestion(question); const sensitive = answer.sensitive || category === 'work_authorization'; const now = new Date().toISOString()
    await onSave({ ...answer, originalQuestion: question, normalizedQuestion: normalizeQuestion(question), category, answer: text, sensitive, reuseEnabled: sensitive ? false : answer.reuseEnabled, updatedAt: now, lastConfirmedAt: now, history: [...answer.history, { answer: answer.answer, updatedAt: answer.updatedAt }] })
  }
  return <article className="answer-card"><div className="row spread"><div><span className="pill">{answer.category}</span>{answer.sensitive && <span className="pill warning">Sensitive</span>}</div><button className="text danger" onClick={onDelete}>Delete</button></div><label>Question<input value={question} onChange={e => setQuestion(e.target.value)} onBlur={() => void commit()}/></label><label>Saved answer<textarea rows={3} value={text} onChange={e => setText(e.target.value)} onBlur={() => void commit()}/></label><div className="row spread"><small className="muted">Last confirmed {answer.lastConfirmedAt ? new Date(answer.lastConfirmedAt).toLocaleDateString() : 'never'} · {answer.sourceApplication || 'Manually added'} · {Math.max(1, answer.history.length + 1)} version(s)</small>{answer.sensitive ? <span className="pill warning">Always confirm manually</span> : <label className="switch"><input type="checkbox" checked={answer.reuseEnabled} onChange={e => void onSave({ ...answer, reuseEnabled: e.target.checked, updatedAt: new Date().toISOString() })}/> Allow reuse</label>}</div></article>
}
function TaskCard({ task, resumes, onSelectResume, onEdit, onFill, onDraft, onLookup, onApprove, onRecoverUncertain, onSaveAnswer }: { task: ApplicationTask; resumes: CandidateProfile['resumes']; onSelectResume: (id: string) => void; onEdit: (t: ApplicationTask, id: string, v: string) => void; onFill: () => void; onDraft: (f: DetectedField) => void; onLookup: (f: DetectedField) => void; onApprove: () => void; onRecoverUncertain: () => void; onSaveAnswer: (f: DetectedField) => void }) {
  const missing = task.fields.filter(f => f.required && !f.value && !f.mappedValue).length
  return <section className="panel task-panel"><div className="row spread"><div><div className="eyebrow">PREPARATION</div><h2>{task.company || new URL(task.url).hostname}</h2><p className="muted">{task.title} · {task.engine}</p></div><span className={`pill ${task.state === 'ready_for_review' ? 'success' : task.state.includes('failed') ? 'warning' : ''}`}>{task.state.replaceAll('_', ' ')}</span></div>{task.message && <div className={task.state === 'submission_uncertain' || task.state === 'needs_user' ? 'notice inline-warning' : 'muted small-note'}>{task.message}</div>}
    <div className="field-list">{task.fields.map(field => <article className="field" key={field.id}><div className="row spread field-title"><label htmlFor={`${task.id}-${field.id}`}>{field.label || '(Unlabeled field)'} {field.required && <b className="required">*</b>}</label><span className="confidence">{Math.round(field.confidence * 100)}%</span></div><div className="muted field-source">{field.profilePath ? `Profile · ${field.profilePath}` : field.source === 'ats_adapter' ? 'ATS adapter' : field.reason || 'Review mapping'}{field.status === 'filled' ? ' · applied and read back' : ''}</div><div className="muted tiny">Actual page value: {field.fieldType === 'checkbox' || field.fieldType === 'radio' ? (field.checked ? `Selected (${field.value || 'yes'})` : 'Not selected') : field.value || '(blank)'}</div>{field.mappedValue !== undefined && <div className="muted tiny">Proposed value: {field.mappedValue || '(blank)'}{field.status === 'filled' ? ' · confirmed in page' : ' · not yet confirmed in page'}</div>}{field.options?.length ? <input id={`${task.id}-${field.id}`} list={`${task.id}-${field.id}-options`} value={field.mappedValue ?? field.value} onChange={e => onEdit(task, field.id, e.target.value)}/> : field.fieldType === 'textarea' || field.label.length > 80 ? <textarea id={`${task.id}-${field.id}`} rows={3} value={field.mappedValue ?? field.value} onChange={e => onEdit(task, field.id, e.target.value)} placeholder="Enter a verified answer"/> : <input id={`${task.id}-${field.id}`} type={field.fieldType === 'email' ? 'email' : field.fieldType === 'phone' ? 'tel' : 'text'} value={field.mappedValue ?? field.value} onChange={e => onEdit(task, field.id, e.target.value)} placeholder={field.fieldType === 'file' ? 'Select the resume on the website manually' : 'Enter or map a value'}/>}{field.options?.length ? <datalist id={`${task.id}-${field.id}-options`}>{field.options.map(o => <option key={o} value={o}/>)}</datalist> : null}{field.fieldType === 'file' && <p className="muted tiny">Browser file picker required; this extension cannot set local paths.</p>}<div className="row field-actions"><button className="text" onClick={() => onLookup(field)}>Find saved answer</button>{/why|interested|tell us|describe|motivation/i.test(field.label) && <button className="text" onClick={() => onDraft(field)}>Draft with AI</button>}<button className="text" onClick={() => onSaveAnswer(field)}>Save answer</button></div></article>)}</div>
    <label className="resume-select">Resume for this application<select value={task.selectedResumeId ?? ''} onChange={e => onSelectResume(e.target.value)}><option value="">Choose a resume in the application page</option>{resumes.map(r => <option key={r.id} value={r.id}>{r.fileName} · {r.targetRole || 'General'} · {r.version}</option>)}</select></label>{resumes.length > 0 && !task.selectedResumeId && <p className="muted tiny">Choose a resume here, then select the matching file in the job site's file picker. The extension does not assign local file paths.</p>}
    {missing > 0 && <p className="muted small-note">{missing} required field(s) need an answer before the page can validate.</p>}<div className="row actions"><button className="primary" disabled={task.state === 'submitting' || task.state === 'paused' || task.state === 'cancelled'} onClick={onFill}>Fill and validate</button>{task.state === 'ready_for_review' && <button className="danger-button" onClick={onApprove}>Review complete · Submit this application</button>}</div>
    {task.state === 'confirmation_observed' && <div className="success-banner">Confirmation observed on the application page.</div>}{task.state === 'submission_uncertain' && <div className="notice inline-warning">Submission outcome uncertain. Check the website before taking another action. <button className="secondary" onClick={onRecoverUncertain}>I verified it was not submitted</button></div>}
  </section>
}
function TaskSummary({ task, onOpen, onCancel, onPause, onResume }: { task: ApplicationTask; onOpen: () => void; onCancel: () => void; onPause: () => void; onResume: () => void }) {
  const canPause = canTransition(task.state, 'paused')
  const canResume = (task.state === 'paused' || task.state === 'needs_user') && canTransition(task.state, 'mapping')
  const canCancel = canTransition(task.state, 'cancelled')
  return <article className="queue-item"><div><strong>{task.company || new URL(task.url).hostname}</strong><p className="muted">{task.title} · {task.state.replaceAll('_', ' ')}</p>{task.message && <small>{task.message}</small>}</div><div className="row"><button className="secondary" onClick={onOpen}>Review</button>{canResume && <button className="secondary" onClick={onResume}>Resume</button>}{canPause && <button className="secondary" onClick={onPause}>Pause</button>}{canCancel && <button className="text danger" onClick={onCancel}>Cancel</button>}</div></article>
}
function ProfileForm({ value, onSave }: { value: CandidateProfile; onSave: (p: CandidateProfile) => void }) {
  const [form, setForm] = useState(value); useEffect(() => setForm(value), [value])
  function input(section: 'personal' | 'preferences', key: string, title: string, type = 'text') { const part = form[section] as Record<string, string>; return <label>{title}<input type={type} value={part[key] ?? ''} onChange={e => setForm(current => section === 'personal' ? { ...current, personal: { ...current.personal, [key]: e.target.value } } : { ...current, preferences: { ...current.preferences, [key]: e.target.value } })}/></label> }
  function updateEducation(recordId: string, patch: Partial<CandidateProfile['education'][number]>) { setForm({ ...form, education: form.education.map(record => record.id === recordId ? { ...record, ...patch } : record) }) }
  function updateExperience(recordId: string, patch: Partial<CandidateProfile['experience'][number]>) { setForm({ ...form, experience: form.experience.map(record => record.id === recordId ? { ...record, ...patch } : record) }) }
  function updateProject(recordId: string, patch: Partial<CandidateProfile['projects'][number]>) { setForm({ ...form, projects: form.projects.map(record => record.id === recordId ? { ...record, ...patch } : record) }) }
  return <><article className="panel"><h2>Personal information</h2><div className="form-grid">{input('personal', 'firstName', 'First name')}{input('personal', 'lastName', 'Last name')}{input('personal', 'fullName', 'Full/legal name')}{input('personal', 'email', 'Email', 'email')}{input('personal', 'phone', 'Phone', 'tel')}{input('personal', 'location', 'Location')}</div></article>
    <article className="panel"><div className="row spread"><h2>Education</h2><button className="secondary" onClick={() => setForm({ ...form, education: [...form.education, { id: id(), institution: '', degree: '', specialization: '', startDate: '', graduationDate: '', current: false, gpa: '' }] })}>Add education</button></div>{form.education.map(record => <div className="record" key={record.id}><div className="row spread"><strong>Education record</strong><button className="text danger" onClick={() => setForm({ ...form, education: form.education.filter(r => r.id !== record.id) })}>Remove</button></div><div className="form-grid"><label>Institution<input value={record.institution} onChange={e => updateEducation(record.id, { institution: e.target.value })}/></label><label>Degree<input value={record.degree} onChange={e => updateEducation(record.id, { degree: e.target.value })}/></label><label>Specialization<input value={record.specialization} onChange={e => updateEducation(record.id, { specialization: e.target.value })}/></label><label>Start date<input value={record.startDate} onChange={e => updateEducation(record.id, { startDate: e.target.value })}/></label><label>Graduation date<input value={record.graduationDate} onChange={e => updateEducation(record.id, { graduationDate: e.target.value })}/></label><label>GPA / CGPA<input value={record.gpa} onChange={e => updateEducation(record.id, { gpa: e.target.value })}/></label><label className="switch"><input type="checkbox" checked={record.current} onChange={e => updateEducation(record.id, { current: e.target.checked })}/> Currently enrolled</label></div></div>)}</article>
    <article className="panel"><div className="row spread"><h2>Skills</h2></div><label>Comma-separated skills<textarea rows={2} value={form.skills.join(', ')} onChange={e => setForm({ ...form, skills: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}/></label></article>
    <article className="panel"><div className="row spread"><h2>Experience</h2><button className="secondary" onClick={() => setForm({ ...form, experience: [...form.experience, { id: id(), company: '', title: '', employmentType: '', startDate: '', endDate: '', responsibilities: '' }] })}>Add experience</button></div>{form.experience.map(record => <div className="record" key={record.id}><div className="row spread"><strong>Experience record</strong><button className="text danger" onClick={() => setForm({ ...form, experience: form.experience.filter(r => r.id !== record.id) })}>Remove</button></div><div className="form-grid"><label>Company<input value={record.company} onChange={e => updateExperience(record.id, { company: e.target.value })}/></label><label>Position<input value={record.title} onChange={e => updateExperience(record.id, { title: e.target.value })}/></label><label>Employment type<input value={record.employmentType} onChange={e => updateExperience(record.id, { employmentType: e.target.value })}/></label><label>Start date<input value={record.startDate} onChange={e => updateExperience(record.id, { startDate: e.target.value })}/></label><label>End date<input value={record.endDate} onChange={e => updateExperience(record.id, { endDate: e.target.value })}/></label></div><label>Verified responsibilities<textarea rows={3} value={record.responsibilities} onChange={e => updateExperience(record.id, { responsibilities: e.target.value })}/></label></div>)}</article>
    <article className="panel"><div className="row spread"><h2>Projects</h2><button className="secondary" onClick={() => setForm({ ...form, projects: [...form.projects, { id: id(), name: '', description: '', technologies: '', url: '' }] })}>Add project</button></div>{form.projects.map(project => <div className="record" key={project.id}><div className="row spread"><strong>Project</strong><button className="text danger" onClick={() => setForm({ ...form, projects: form.projects.filter(p => p.id !== project.id) })}>Remove</button></div><div className="form-grid"><label>Project name<input value={project.name} onChange={e => updateProject(project.id, { name: e.target.value })}/></label><label>Technologies<input value={project.technologies} onChange={e => updateProject(project.id, { technologies: e.target.value })}/></label><label className="wide">Link<input type="url" value={project.url} onChange={e => updateProject(project.id, { url: e.target.value })}/></label></div><label>Verified description<textarea rows={3} value={project.description} onChange={e => updateProject(project.id, { description: e.target.value })}/></label></div>)}</article>
    <article className="panel"><h2>Resumes</h2><p className="muted">Track resume versions here. Select the matching file through the application website's file picker; file contents are not copied into this extension.</p>{form.resumes.map(resume => <div className="row spread resume-row" key={resume.id}><div><strong>{resume.fileName}</strong><small className="muted">{resume.targetRole || 'General'} · {resume.fileType} · {resume.version}</small></div><button className="text danger" onClick={() => setForm({ ...form, resumes: form.resumes.filter(r => r.id !== resume.id) })}>Remove</button></div>)}<label>Add resume metadata<input type="file" accept=".pdf,.doc,.docx" onChange={e => { const file = e.target.files?.[0]; if (!file) return; setForm({ ...form, resumes: [...form.resumes, { id: id(), fileName: file.name, fileType: file.type || file.name.split('.').pop() || 'unknown', version: 'v1', targetRole: '', createdAt: new Date().toISOString() }] }); e.target.value = '' }}/></label><p className="muted tiny">File selection above records metadata only and does not upload or retain the file.</p></article>
    <article className="panel"><h2>Preferences</h2><div className="form-grid">{input('preferences', 'relocation', 'Relocation preference')}{input('preferences', 'availability', 'Availability / start date')}{input('preferences', 'workAuthorization', 'Work authorization (sensitive)')}</div></article><button className="primary" onClick={() => onSave({ ...form, updatedAt: new Date().toISOString() })}>Save profile</button></>
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>)
