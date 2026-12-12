import { https, Problem, record, uri, type Target } from './target.ts'
import { publication } from './standard.ts'
import { identify } from './input.ts'
import { post } from './routes.ts'
import { lookups, publicApi, rpc } from './network.ts'
import { viewer } from './viewer.ts'
import { settings, type Settings } from './settings.ts'

export type Action = 'open' | 'copy' | 'stream'
export type Effect =
  | { kind: 'navigate'; url: string }
  | { kind: 'copy'; text: string }
  | { kind: 'none'; reason: string }
type Input = {
  input: string
  action?: Action
  tags?: string[]
  publications?: string[]
  options?: Partial<Settings>
}
const home = 'https://pdsls.dev'
function inspect(t: Target) {
  if (t.kind === 'server') return home + '/' + t.host
  if (t.kind === 'blob') return home + '/at://' + t.actor + (t.cid ? '/blob/' + t.cid : '/blobs')
  return home + '/' + uri(t)
}
function navigate(url: string): Effect {
  https(url)
  return { kind: 'navigate', url }
}
function none(reason: string): Effect {
  return { kind: 'none', reason }
}
export async function planAction(
  { input, tags = [], publications = [], action = 'open', options = {} }: Input,
  request: typeof fetch = fetch,
): Promise<Effect> {
  const s = settings(options)
  if ((action === 'copy' && !s.copyUriEnabled) || (action === 'stream' && !s.jetstreamEnabled))
    return none('Disabled')
  try {
    const net = lookups(request)
    const result = await identify(
      input,
      tags,
      net,
      action === 'open' && s.pdsFallback && !publications.length,
    )
    const { reverse } = result
    let t = result.target
    if (!t && !reverse && publications.length) {
      if (new Set(publications).size !== 1) return none('Multiple publications')
      const pub = record(publications[0], 'site.standard.publication')
      const verified = await publication(pub, net, request)
      const page = https(input)
      if (
        verified.origin !== page.origin ||
        verified.pathname.replace(/\/$/, '') !== page.pathname.replace(/\/$/, '')
      )
        return none('Unverified publication')
      t = pub
    }
    if (!t)
      return action === 'open' && s.alwaysOpen && !reverse ? navigate(home) : none('No matching AT URI')
    const api = s.alwaysApi || (reverse && s.pdslsOpensApi)
    if (t.kind === 'server') {
      if (action !== 'open') return none('Server has no AT URI')
      return navigate(api ? rpc('https://' + t.host, t) : reverse ? 'https://' + t.host : inspect(t))
    }
    const thread = !reverse && s.getPostThread && t.kind === 'record' && t.collection === post
    if (action === 'open' && !api && !reverse && !thread) return navigate(inspect(t))
    const actor = await net.resolve(t.actor)
    const ref = { ...t, actor }
    if (action === 'copy')
      return ref.kind === 'blob' ? none('Blob has no AT URI') : { kind: 'copy', text: uri(ref) }
    if (action === 'stream') {
      const query = new URLSearchParams({ type: 'jetstream', dids: actor })
      if (ref.kind !== 'blob' && ref.collection) query.set('collections', ref.collection)
      return navigate(home + '/streams?' + query)
    }
    if (!api && ref.kind !== 'blob') {
      if (thread)
        return navigate(
          publicApi +
            'app.bsky.feed.getPostThread?uri=' +
            uri(ref) +
            '&depth=' +
            s.replyCount +
            '&parentHeight=' +
            s.parentCount,
        )
      if (reverse) {
        const dest = await viewer(ref, s.viewer, net, request)
        if (dest) return navigate(dest)
      }
    }
    return navigate(rpc(await net.endpoint(actor), ref))
  } catch (error) {
    return none(
      error instanceof Problem
        ? error.message
        : error instanceof URIError
          ? 'Malformed URL'
          : 'Lookup failed. Check network access',
    )
  }
}
