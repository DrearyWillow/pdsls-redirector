import assert from 'node:assert/strict'
import { planAction } from '../src/plan.ts'
const input = 'https://bsky.app/profile/bsky.app'
const copy = await planAction({ input, action: 'copy', options: { copyUriEnabled: true } })
assert.equal(copy.kind, 'copy', copy.reason)
assert.match(copy.text, /^at:\/\/did:plc:[a-z2-7]{24}$/)
const raw = await planAction({ input: copy.text, options: { alwaysApi: true } })
assert.equal(raw.kind, 'navigate', raw.reason)
const response = await fetch(raw.url, { signal: AbortSignal.timeout(8000) })
assert.equal(response.status, 200)
assert.equal((await response.json()).did, copy.text.slice(5))
console.log('Verified bsky.app handle, DID document and describeRepo response')
