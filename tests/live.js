import assert from 'node:assert/strict'
import { planAction } from '../src/plan.ts'
async function read(url, init) {
  const response = await fetch(url, { ...init, headers: { Origin: 'https://example.org' } })
  console.log(new URL(url).host, response.status, response.headers.get('access-control-allow-origin'))
  return response
}
const input = 'https://bsky.app/profile/bsky.app'
const copy = await planAction({ input, action: 'copy' }, read)
assert.equal(copy.kind, 'copy', copy.reason)
assert.match(copy.text, /^at:\/\/did:plc:[a-z2-7]{24}$/)
const raw = await planAction({ input: copy.text, options: { json: 'always' } }, read)
assert.equal(raw.kind, 'navigate', raw.reason)
const response = await read(raw.url, { signal: AbortSignal.timeout(8000) })
assert.equal(response.status, 200)
assert.equal((await response.json()).did, copy.text.slice(5))
console.log('Verified bsky.app handle, DID document and describeRepo response')
