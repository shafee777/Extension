export function extractJobDescription(document: Document): string {
  const root = document.querySelector('.job__description, [data-job-description], [class*="jobDescription"], [class*="description"], article, main')
  if (!root) return ''
  const clone = root.cloneNode(true) as HTMLElement
  clone.querySelectorAll('form, input, textarea, select, button, script, style, [role="button"], [contenteditable="true"]').forEach(element => element.remove())
  return (clone.innerText || clone.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 6000)
}
