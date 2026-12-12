import { at, did, https, Problem, record, uri, validHost, type At, type Target } from './target.ts'
export const publicApi = 'https://public.api.bsky.app/xrpc/'
export function rpc(origin: string, t: Target) {
  const base = origin + '/xrpc/com.atproto.'
  if (t.kind === 'server') return base + 'sync.listRepos?limit=1000'
  if (t.kind === 'blob')
    return (
      base +
      (t.cid
        ? 'sync.getBlob?did=' + t.actor + '&cid=' + t.cid
        : 'sync.listBlobs?did=' + t.actor + '&limit=1000')
    )
  const params = '?repo=' + t.actor
  if (!t.collection) return base + 'repo.describeRepo' + params
  return (
    base +
    'repo.' +
    (t.key ? 'getRecord' : 'listRecords') +
    params +
    '&collection=' +
    t.collection +
    (t.key ? '&rkey=' + encodeURIComponent(t.key) : '&limit=100')
  )
}
export class Missing extends Problem {}
type Fields = Record<string, unknown>
export function field(obj: unknown, key: string): unknown {
  return obj && typeof obj === 'object' ? (obj as Fields)[key] : undefined
}
export function string(s: unknown) {
  if (typeof s !== 'string' || !s) throw new Problem('Missing record field')
  return s
}
const cache = new Map<string, { expires: number; value: Fields }>()
export function lookups(request: typeof fetch = fetch) {
  const pending = new Map<string, Promise<Fields>>()
  const deadline = AbortSignal.timeout(20000)
  async function load(url: string) {
    const response = await request(url, {
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.any([deadline, AbortSignal.timeout(6500)]),
    })
    if (
      response.status === 400 &&
      field(await response.json().catch(() => null), 'error') === 'RecordNotFound'
    )
      throw new Missing('Record not found')
    if (response.status === 404) throw new Missing('Record not found')
    if (!response.ok) throw new Problem('Lookup failed (' + response.status + ')')
    return (await response.json()) as Fields
  }
  function get(url: string, persist = false) {
    if (persist && request === globalThis.fetch) {
      const hit = cache.get(url)
      if (hit && hit.expires > Date.now()) return Promise.resolve(hit.value)
    }
    if (!pending.has(url))
      pending.set(
        url,
        load(url).then((value) => {
          if (persist && request === globalThis.fetch) {
            if (cache.size >= 100) cache.delete(cache.keys().next().value!)
            cache.set(url, { expires: Date.now() + 60000, value })
          }
          return value
        }),
      )
    return pending.get(url)!
  }
  async function doc(id: string) {
    if (!did(id)) throw new Problem('Invalid DID')
    const data = await get(
      id.startsWith('did:web:')
        ? 'https://' + id.slice(8) + '/.well-known/did.json'
        : 'https://plc.directory/' + id,
      true,
    )
    if (data.id !== id) throw new Problem('Mismatched identity')
    return data
  }
  async function resolve(actor: string) {
    if (did(actor)) return actor
    if (!validHost(actor)) throw new Problem('Invalid handle')
    const id = string(
      (await get(publicApi + 'com.atproto.identity.resolveHandle?handle=' + actor, true)).did,
    )
    const { alsoKnownAs } = await doc(id)
    if (!Array.isArray(alsoKnownAs) || !alsoKnownAs.includes('at://' + actor))
      throw new Problem('Unverified handle')
    return id
  }
  async function handle(id: string) {
    const { alsoKnownAs } = await doc(id)
    const h =
      Array.isArray(alsoKnownAs) &&
      alsoKnownAs
        .map((x) => (typeof x === 'string' && x.startsWith('at://') ? x.slice(5) : ''))
        .find(validHost)
    if (!h || (await resolve(h)) !== id) throw new Problem('Unverified handle')
    return h as string
  }
  async function endpoint(id: string) {
    const { service } = await doc(id)
    const pds =
      Array.isArray(service) &&
      service.find(
        (s) =>
          s.type === 'AtprotoPersonalDataServer' && ['#atproto_pds', id + '#atproto_pds'].includes(s.id),
      )
    const u = https(string(pds?.serviceEndpoint))
    if (u.pathname !== '/' || u.search || u.hash) throw new Problem('Invalid PDS origin')
    return u.origin
  }
  async function read(ref: At) {
    if (!ref.key) throw new Problem('Expected a record')
    const t = { ...ref, actor: await resolve(ref.actor) }
    const data = await get(rpc(await endpoint(t.actor), t))
    if (data.uri !== uri(t) || !data.value || typeof data.value !== 'object')
      throw new Problem('Mismatched record')
    return data.value as Fields
  }
  async function find(actor: string, collection: string, match: (v: Fields) => boolean) {
    const id = await resolve(actor)
    const base = rpc(await endpoint(id), at(id, collection)!)
    let result: At | undefined,
      cursor = ''
    const seen = new Set<string>()
    for (let page = 0; page < 5; page++) {
      const data = await get(base + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''))
      if (!Array.isArray(data.records)) throw new Problem('Invalid collection')
      for (const row of data.records) {
        const value = field(row, 'value')
        if (!value || typeof value !== 'object' || !match(value as Fields)) continue
        const ref = record(field(row, 'uri'), collection)
        if (ref.actor !== id || result) throw new Problem('Ambiguous record')
        result = ref
      }
      if (!data.cursor) return result
      cursor = string(data.cursor)
      if (seen.has(cursor)) break
      seen.add(cursor)
    }
    throw new Problem('Incomplete search')
  }
  return { resolve, handle, endpoint, read, find }
}
export type Lookup = ReturnType<typeof lookups>
