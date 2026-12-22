import { beforeEach, describe, expect, it, vi } from 'vitest'
import { detectAts, fillPage, scanPage, submitPage, validatePage } from '../src/automation/dom'
import { extractJobDescription } from '../src/automation/job-context'

beforeEach(() => {
  document.body.innerHTML = ''
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{ width: 100, height: 20 } as DOMRect] as unknown as DOMRectList)
  history.replaceState({}, '', '/')
})

describe('ATS and universal page detection', () => {
  it('recognizes a Greenhouse application with platform and form evidence', () => {
    document.body.innerHTML = '<form id="application_form"><input name="first_name"></form>'
    expect(detectAts('https://boards.greenhouse.io/example/jobs/1', 'application_form', document)).toMatchObject({ ats: 'Greenhouse', supported: true })
  })
  it('recognizes unsupported Workday but retains universal fallback', () => {
    expect(detectAts('https://example.myworkdayjobs.com/en-US/Careers/job/1', '<form></form>')).toMatchObject({ ats: 'Workday', supported: false })
  })
  it('removes application controls and user-entered values from AI job context', () => {
    document.body.innerHTML = '<main><h1>Engineer</h1><p>Build tools with TypeScript.</p><form><label>Email address<input value="private@example.com"></label><button>Submit</button></form></main>'
    const description = extractJobDescription(document)
    expect(description).toContain('Build tools with TypeScript.')
    expect(description).not.toContain('private@example.com')
    expect(description).not.toContain('Email address')
  })
  it('extracts labels, required state, options and the universal source', () => {
    document.body.innerHTML = '<h1>Software Intern</h1><form id="application_form"><label for="email">Email address</label><input id="email" type="email" required><label for="degree">Degree</label><select id="degree"><option>Choose</option><option>Bachelor</option></select></form>'
    const scan = scanPage()
    expect(scan.relevant).toBe(true)
    expect(scan.fields).toHaveLength(2)
    expect(scan.fields[0]).toMatchObject({ label: 'Email address', fieldType: 'email', required: true, source: 'universal' })
    expect(scan.fields[1].options).toContain('Bachelor')
  })
})

describe('safe fill, validation and submission boundary', () => {
  const reviewedFields = () => scanPage().fields.map(field => ({ elementRef: field.elementRef, value: field.value, checked: field.checked, optionValue: field.optionValue }))
  it('fills blanks and preserves information already typed by the user', () => {
    document.body.innerHTML = '<form id="application_form"><input id="first" value=""/><input id="second" value="Keep this"/></form>'
    const refs = scanPage().fields.map(f => f.elementRef)
    const result = fillPage([{ elementRef: refs[0], value: 'Ada' }, { elementRef: refs[1], value: 'Replace' }])
    expect(result.filled).toEqual([refs[0]])
    expect((document.querySelector('#first') as HTMLInputElement).value).toBe('Ada')
    expect((document.querySelector('#second') as HTMLInputElement).value).toBe('Keep this')
  })
  it('checks and unchecks checkboxes only when replacement is explicit', () => {
    document.body.innerHTML = '<form id="application_form"><label><input id="relocate" type="checkbox" value="yes"> Relocate</label></form>'
    const ref = scanPage().fields[0].elementRef
    expect(fillPage([{ elementRef: ref, value: 'yes' }]).skipped).toContain(ref)
    expect((document.querySelector('#relocate') as HTMLInputElement).checked).toBe(false)
    expect(fillPage([{ elementRef: ref, value: 'yes', replace: true }])).toMatchObject({ filled: [ref], skipped: [], failed: [] })
    expect(scanPage().fields[0]).toMatchObject({ checked: true, value: 'yes' })
    expect(fillPage([{ elementRef: ref, value: 'no', replace: true }])).toMatchObject({ filled: [ref], skipped: [], failed: [] })
    expect(scanPage().fields[0]).toMatchObject({ checked: false, value: '' })
  })
  it('selects exactly one radio option and preserves the existing selection without replacement', () => {
    document.body.innerHTML = '<form id="application_form"><label><input id="intern" type="radio" name="kind" value="internship" checked> Internship</label><label><input id="coop" type="radio" name="kind" value="co-op"> Co-op</label></form>'
    const fields = scanPage().fields
    expect(fillPage([{ elementRef: fields[1].elementRef, value: 'Co-op' }]).skipped).toContain(fields[1].elementRef)
    expect((document.querySelector('#intern') as HTMLInputElement).checked).toBe(true)
    expect(fillPage([{ elementRef: fields[1].elementRef, value: 'co-op', replace: true }])).toMatchObject({ filled: [fields[1].elementRef], skipped: [], failed: [] })
    expect((document.querySelector('#intern') as HTMLInputElement).checked).toBe(false)
    expect((document.querySelector('#coop') as HTMLInputElement).checked).toBe(true)
    expect(scanPage().fields.map(f => [f.value, f.checked, f.optionValue])).toEqual([['', false, 'internship'], ['co-op', true, 'co-op']])
  })
  it('reports unsupported choice values as failures', () => {
    document.body.innerHTML = '<form id="application_form"><input type="checkbox" name="ready" value="yes"></form>'
    const ref = scanPage().fields[0].elementRef
    expect(fillPage([{ elementRef: ref, value: 'perhaps', replace: true }])).toMatchObject({ filled: [], skipped: [], failed: [ref] })
  })
  it('reports browser validity problems', () => {
    document.body.innerHTML = '<form id="application_form"><label>Email<input type="email" required></label></form>'
    expect(validatePage()).toMatchObject({ valid: false, issues: ['Email'] })
  })
  it('validates broad international phone syntax without normalizing values', () => {
    document.body.innerHTML = '<form id="application_form"><label>Phone<input id="phone" type="tel"></label></form>'
    const phone = document.querySelector('#phone') as HTMLInputElement
    for (const value of ['+1 (202) 555-0123', '+44 20 7946 0958', '+81-3-1234-5678', '020.7946.0958']) {
      phone.value = value
      expect(validatePage(), value).toMatchObject({ valid: true, issues: [] })
      expect(phone.value).toBe(value)
    }
    phone.value = ''
    expect(validatePage()).toMatchObject({ valid: true, issues: [] })
    phone.value = '12-AB'
    expect(validatePage()).toMatchObject({ valid: false, issues: [expect.stringContaining('Phone: enter 7–15 digits')] })
    phone.value = '123456'
    expect(validatePage().valid).toBe(false)
  })
  it('requires a required phone but permits a blank optional phone', () => {
    document.body.innerHTML = '<form id="application_form"><label>Optional phone<input id="optional" type="tel"></label><label>Required phone<input id="required" type="tel" required></label></form>'
    expect(validatePage()).toMatchObject({ valid: false, issues: ['Required phone'] })
    ;(document.querySelector('#required') as HTMLInputElement).value = '+61 2 9374 4000'
    expect(validatePage()).toMatchObject({ valid: true, issues: [] })
  })
  it('stops at CAPTCHA and never clicks an ambiguous submit target', () => {
    document.body.innerHTML = '<form id="application_form"><input name="name"><div id="captcha">captcha</div><button type="submit">Apply</button></form>'
    expect(submitPage([])).toMatchObject({ started: false })
    document.body.innerHTML = '<form id="application_form"><input name="name"><button type="button">Continue</button></form>'
    expect(submitPage([])).toMatchObject({ started: false })
  })
  it('initiates one clear submission only when explicitly called by the approval flow', () => {
    document.body.innerHTML = '<form id="application_form"><input name="name" value="Ada"><button type="submit">Submit application</button></form>'
    const form = document.querySelector('form')!
    const submit = vi.spyOn(form, 'requestSubmit').mockImplementation(() => undefined)
    const ref = scanPage().fields[0].elementRef
    expect(submitPage([{ elementRef: ref, value: 'Ada' }])).toEqual({ started: true })
    expect(submit).toHaveBeenCalledTimes(1)
  })
  it('rejects changed form values after review', () => {
    document.body.innerHTML = '<form id="application_form"><input name="name" value="Changed"><button type="submit">Submit application</button></form>'
    const ref = scanPage().fields[0].elementRef
    expect(submitPage([{ elementRef: ref, value: 'Reviewed value' }])).toMatchObject({ started: false, reason: expect.stringContaining('changed') })
  })
  it('rejects a URL change at the content-script preflight even if the form is unchanged', () => {
    document.body.innerHTML = '<form id="application_form"><input name="name" value="Ada"><button type="submit">Submit</button></form>'
    const expectedUrl = location.href
    const expected = reviewedFields()
    const requestSubmit = vi.spyOn(document.querySelector('form')!, 'requestSubmit').mockImplementation(() => undefined)
    history.pushState({}, '', `${location.pathname}?review-step=2`)
    expect(submitPage(expected, expectedUrl)).toMatchObject({ started: false, reason: expect.stringContaining('URL changed') })
    expect(requestSubmit).not.toHaveBeenCalled()
    history.replaceState({}, '', location.pathname)
  })
  it('rejects a changed DOM value instead of preferring a stale page value', () => {
    document.body.innerHTML = '<form id="application_form"><input name="project" value="Old"><button type="submit">Submit</button></form>'
    const form = document.querySelector('form')!
    const submit = vi.spyOn(form, 'requestSubmit').mockImplementation(() => undefined)
    const ref = scanPage().fields[0].elementRef
    expect(submitPage([{ elementRef: ref, value: 'Approved replacement' }])).toMatchObject({ started: false, reason: expect.stringContaining('changed') })
    expect(submit).not.toHaveBeenCalled()
  })
  it('rejects a blank reviewed field that became populated after review', () => {
    document.body.innerHTML = '<form id="application_form"><input name="optional"><button type="submit">Submit</button></form>'
    const ref = scanPage().fields[0].elementRef
    ;(document.querySelector('input') as HTMLInputElement).value = 'Added after review'
    expect(submitPage([{ elementRef: ref, value: '' }])).toMatchObject({ started: false, reason: expect.stringContaining('changed') })
  })
  it('rejects changed checkbox and radio checked states after review', () => {
    document.body.innerHTML = '<form id="application_form"><input type="checkbox" name="relocate"><input id="intern" type="radio" name="kind" value="intern"><input id="coop" type="radio" name="kind" value="coop" checked><button type="submit">Submit</button></form>'
    const expected = reviewedFields()
    ;(document.querySelector('[type="checkbox"]') as HTMLInputElement).checked = true
    expect(submitPage(expected)).toMatchObject({ started: false, reason: expect.stringContaining('selection changed') })
    const reviewedAgain = reviewedFields()
    ;(document.querySelector('#intern') as HTMLInputElement).checked = true
    expect(submitPage(reviewedAgain)).toMatchObject({ started: false, reason: expect.stringContaining('selection changed') })
  })
  it('accepts unchanged unchecked and checked radio options by comparing answer, selection, and option identity separately', () => {
    document.body.innerHTML = '<form id="application_form"><input id="intern" type="radio" name="kind" value="internship"><input id="coop" type="radio" name="kind" value="co-op" checked><button type="submit">Submit</button></form>'
    const form = document.querySelector('form')!
    const submit = vi.spyOn(form, 'requestSubmit').mockImplementation(() => undefined)
    const fields = scanPage().fields
    expect(fields.map(field => [field.value, field.checked, field.optionValue])).toEqual([['', false, 'internship'], ['co-op', true, 'co-op']])
    expect(submitPage(reviewedFields())).toEqual({ started: true })
    expect(submit).toHaveBeenCalledTimes(1)
  })
  it('rejects a changed radio option identity even when its checked state is unchanged', () => {
    document.body.innerHTML = '<form id="application_form"><input id="intern" type="radio" name="kind" value="internship"><input id="coop" type="radio" name="kind" value="co-op" checked><button type="submit">Submit</button></form>'
    const expected = reviewedFields()
    ;(document.querySelector('#intern') as HTMLInputElement).value = 'placement'
    expect(submitPage(expected)).toMatchObject({ started: false, reason: expect.stringContaining('option changed') })
  })
  it('accepts an unchanged unchecked checkbox and rejects a changed checkbox state', () => {
    document.body.innerHTML = '<form id="application_form"><input id="relocate" type="checkbox" value="yes"><button type="submit">Submit</button></form>'
    vi.spyOn(document.querySelector('form')!, 'requestSubmit').mockImplementation(() => undefined)
    const expected = reviewedFields()
    expect(submitPage(expected)).toEqual({ started: true })
    const reviewedAgain = reviewedFields()
    ;(document.querySelector('#relocate') as HTMLInputElement).checked = true
    expect(submitPage(reviewedAgain)).toMatchObject({ started: false, reason: expect.stringContaining('selection changed') })
  })
  it.each([
    ['text', '<input name="field" value="before">'],
    ['email', '<input name="field" type="email" value="before@example.test">'],
    ['phone', '<input name="field" type="tel" value="+1 202 555 0123">'],
    ['select', '<select name="field"><option value="a" selected>A</option><option value="b">B</option></select>'],
  ])('rejects a changed reviewed %s value', (_type, control) => {
    document.body.innerHTML = `<form id="application_form">${control}<button type="submit">Submit</button></form>`
    const expected = reviewedFields()
    const element = document.querySelector('[name="field"]') as HTMLInputElement | HTMLSelectElement
    if (element instanceof HTMLSelectElement) element.value = 'b'
    else element.value = element.type === 'email' ? 'after@example.test' : element.type === 'tel' ? '+44 20 7946 0958' : 'after'
    expect(submitPage(expected)).toMatchObject({ started: false, reason: expect.stringContaining('changed') })
  })
  it('rejects a removed and replaced reviewed field', () => {
    document.body.innerHTML = '<form id="application_form"><input id="reviewed" name="field" value="same"><button type="submit">Submit</button></form>'
    const expected = reviewedFields()
    const old = document.querySelector('#reviewed')!
    old.replaceWith(Object.assign(document.createElement('input'), { id: 'replacement', name: 'field', value: 'same' }))
    expect(submitPage(expected)).toMatchObject({ started: false, reason: expect.stringContaining('form changed') })
  })
  it('rejects new page fields after a review snapshot', () => {
    document.body.innerHTML = '<form id="application_form"><input name="first" value="Ada"><button type="submit">Submit</button></form>'
    const expected = scanPage().fields.map(field => ({ elementRef: field.elementRef, value: field.value, checked: field.checked ?? false }))
    const extra = document.createElement('input'); extra.name = 'added'; document.querySelector('form')!.append(extra)
    expect(submitPage(expected)).toMatchObject({ started: false, reason: expect.stringContaining('fields changed') })
  })
  it('rejects a removed reviewed field after a review snapshot', () => {
    document.body.innerHTML = '<form id="application_form"><input name="first" value="Ada"><input name="last" value="Lovelace"><button type="submit">Submit</button></form>'
    const expected = reviewedFields()
    document.querySelector('[name="last"]')!.remove()
    expect(submitPage(expected)).toMatchObject({ started: false, reason: expect.stringContaining('fields changed') })
  })
})
