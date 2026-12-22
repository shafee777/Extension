import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const delayedResponseMs = 4000
const html = `<!doctype html>
<html><head><title>Software Engineering Intern | QA Fixture</title></head>
<body><main><h1>Software Engineering Intern</h1><p>Local synthetic application fixture.</p>
<form id="application_form" action="/submit" method="post">
  <label for="project">Project</label><input id="project" name="project" value="Existing project" required>
  <label for="phone">Phone</label><input id="phone" name="phone" type="tel" value="+1 555 234 5678" required>
  <label for="relocate">Willing to relocate</label><input id="relocate" name="relocate" type="checkbox" value="yes">
  <fieldset><legend>Program</legend>
    <label for="internship">Internship</label><input id="internship" name="program" type="radio" value="internship">
    <label for="coop">Co-op</label><input id="coop" name="program" type="radio" value="co-op">
  </fieldset>
  <label for="optional">Optional</label><input id="optional" name="optional">
  <button type="submit">Submit application</button>
</form></main>
<script>
document.querySelector('#application_form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const scenario = new URL(location.href).searchParams.get('scenario') || 'success';
  try {
    const response = await fetch('/submit?scenario=' + encodeURIComponent(scenario), { method: 'POST', body: new FormData(form) });
    if (!response.ok) {
      document.title = 'Submission response not confirmed';
      document.body.innerHTML = '<main><h1>Submission was not confirmed</h1><p>The local endpoint returned HTTP ' + response.status + '.</p></main>';
      return;
    }
    document.title = 'Application submitted';
    document.body.innerHTML = '<main><h1>Thank you for applying</h1><p>Application submitted to the local QA fixture.</p></main>';
  } catch {
    document.title = 'Submission response uncertain';
    document.body.innerHTML = '<main><h1>Submission response unavailable</h1><p>The local connection ended after the request was received.</p></main>';
  }
});
</script></body></html>`

export function createQa003RadioFixtureServer() {
  const records = []
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1:57580')
    if (request.method === 'GET' && url.pathname === '/application') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      response.end(html)
      return
    }
    if (request.method === 'GET' && url.pathname === '/records') {
      response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
      response.end(JSON.stringify(records, null, 2))
      return
    }
    if (request.method === 'POST' && url.pathname === '/submit') {
      const chunks = []
      for await (const chunk of request) chunks.push(chunk)
      const scenario = url.searchParams.get('scenario') ?? 'success'
      const record = { at: new Date().toISOString(), scenario, status: 'received', contentType: request.headers['content-type'] ?? '', bodyBytes: Buffer.concat(chunks).length }
      records.push(record)
      if (scenario === 'disconnect') {
        record.status = 'connection_terminated'
        response.destroy()
        return
      }
      if (scenario === 'delayed') await new Promise(resolveDelay => setTimeout(resolveDelay, delayedResponseMs))
      const status = scenario === 'reject' ? 422 : scenario === 'server-error' ? 500 : ['success', 'duplicate', 'delayed'].includes(scenario) ? 204 : 400
      record.status = status
      response.writeHead(status)
      response.end()
      return
    }
    response.writeHead(404)
    response.end('Not found')
  })
  return { server, records }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const { server } = createQa003RadioFixtureServer()
  server.listen(57580, '127.0.0.1', () => console.log('QA-003 radio fixture: http://127.0.0.1:57580/application'))
  process.on('SIGINT', () => server.close(() => process.exit(0)))
  process.on('SIGTERM', () => server.close(() => process.exit(0)))
}
