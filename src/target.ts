import { isValidHandle, isValidNsid, isValidRecordKey } from '@atproto/syntax'

export type At = { actor: string } & (
  | { kind: 'repo'; collection?: never; key?: never }
  | { kind: 'collection'; collection: string; key?: never }
  | { kind: 'record'; collection: string; key: string }
)
export type Target =
  | At
  | { kind: 'blob'; actor: string; cid?: string }
  | { kind: 'server'; host: string }
export class Problem extends Error {}

export function did(s: string) {
  return (
    typeof s === 'string' &&
    (/^did:plc:[a-z2-7]{24}$/.test(s) || (s.startsWith('did:web:') && validHost(s.slice(8))))
  )
}
export function validHost(s: string) {
  return !!s && isValidHandle(s) && !/(^|\.)(localhost|local|internal)$/i.test(s)
}
export function at(actor: string, collection?: string, key?: string): At | undefined {
  if (!actor || actor.startsWith('@did:')) return
  if (!did(actor)) {
    actor = actor.replace(/^@/, '').toLowerCase()
    if (!validHost(actor)) return
  }
  if (collection === undefined) return key === undefined ? { kind: 'repo', actor } : undefined
  if (!isValidNsid(collection)) return
  if (key === undefined) return { kind: 'collection', actor, collection }
  if (isValidRecordKey(key)) return { kind: 'record', actor, collection, key }
}
export function uri(t: At) {
  return ['at://' + t.actor, t.collection, t.key].filter(Boolean).join('/')
}
export function parseAt(s: unknown): At | undefined {
  if (typeof s !== 'string' || !s.startsWith('at://') || s.length > 8192) return
  const parts = s.slice(5).replace(/\/$/, '').split('/')
  if (parts.length <= 3 && !parts[0].startsWith('@')) return at(parts[0], parts[1], parts[2])
}
export function record(s: unknown, collection?: string) {
  const ref = parseAt(s)
  if (ref?.kind !== 'record' || (collection && ref.collection !== collection))
    throw new Problem('Invalid record reference')
  return ref
}
export function blob(actor: string, cid?: string): Target | undefined {
  if (actor && did(actor) && (cid === undefined || /^bafkrei[a-z2-7]{52}$/.test(cid)))
    return { kind: 'blob', actor, cid }
}
export function https(s: string) {
  const u = URL.parse(s)
  if (!u || u.protocol !== 'https:' || u.username || u.password || u.port || !validHost(u.hostname))
    throw new Problem('Invalid HTTPS destination')
  return u
}
