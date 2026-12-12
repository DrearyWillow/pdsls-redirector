import { at, blob, parseAt, Problem, uri, validHost, type At, type Target } from './target.ts'
import { bluesky, match, post, feed, list, pack } from './routes.ts'
import { Missing, type Lookup } from './network.ts'
import { project } from './tangled.ts'

export const explorers = ['pdsls.dev', 'pds.ls']
export const specialHosts = [
  ...explorers,
  'cdn.bsky.app',
  'video.bsky.app',
  'skychat.social',
  'skyview.social',
  'blue.mackuba.eu',
  'blueviewer.pages.dev',
  'klearsky.pages.dev',
  'swablu.pages.dev',
  'atproto-browser.vercel.app',
  'at.syu.is',
  'atp.tools',
  'badge.blue',
  'atproto.at',
  'bluepy.social',
  'public.api.bsky.app',
]
function embedded(path: string) {
  return parseAt(path.replace(/^at:\/{1,2}/, 'at://'))
}
function explorer(path: string): Target | undefined {
  const [scheme, actor, kind, cid, ...rest] = path.replace(/^at:\/\//, 'at:/').split('/')
  if (scheme === 'at:' && !rest.length) {
    if (kind === 'blobs' && !cid) return blob(actor)
    if (kind === 'blob' && cid) return blob(actor, cid)
    return embedded(path)
  }
  if (validHost(path)) return { kind: 'server', host: path }
}
function xrpc(u: URL, method: string): Target | undefined {
  const q = u.searchParams,
    a = q.get('repo') ?? '',
    c = q.get('collection') ?? '',
    d = q.get('did') ?? ''
  switch (method) {
    case 'com.atproto.sync.listRepos':
      return validHost(u.hostname) ? { kind: 'server', host: u.hostname } : undefined
    case 'com.atproto.sync.listBlobs':
      return blob(d)
    case 'com.atproto.sync.getBlob':
      return blob(d, q.get('cid') ?? '')
    case 'com.atproto.repo.getRecord':
      return at(a, c, q.get('rkey') ?? '')
    case 'com.atproto.repo.listRecords':
      return at(a, c)
    case 'com.atproto.repo.describeRepo':
      return at(a)
    case 'app.bsky.actor.getProfile':
      return at(q.get('actor') ?? '')
    case 'app.bsky.feed.getPostThread':
      return parseAt(q.get('uri'))
  }
}
function direct(u: URL, p: string[]): Target | undefined {
  const host = u.hostname,
    q = u.searchParams
  if (host === 'langit.pages.dev' && p[0] === 'u') p = p.slice(2)
  const [a, b, c, d, e] = p
  if (bluesky.includes(host) && a === 'profile') {
    if (
      p.length === 3 &&
      [
        'search',
        'rss',
        'followers',
        'follows',
        'known-followers',
        'lists',
        'feeds',
        'media',
        'likes',
        'replies',
        'starter-packs',
      ].includes(c)
    )
      return at(b)
    if (
      p.length === 5 &&
      ((c === 'post' && ['liked-by', 'reposted-by', 'quotes', 'image', 'edit-history'].includes(e)) ||
        (c === 'feed' && e === 'liked-by'))
    )
      p = p.slice(0, 4)
  }
  switch (host) {
    case 'cdn.bsky.app':
      if (a === 'img' && c === 'plain' && p.length === 5) return blob(d, e.split('@')[0])
      break
    case 'video.bsky.app':
      if (a === 'watch' && c) return blob(b, c)
      break
    case 'atproto-browser.vercel.app':
    case 'at.syu.is':
      if (a === 'at') return parseAt('at://' + p.slice(1).join('/'))
      break
    case 'aturi.to':
    case 'pinksky.app':
      if (host === 'pinksky.app' && q.has('comments')) return parseAt(q.get('comments'))
      if (a === 'explore' || (a === 'profile' && c !== 'post'))
        return parseAt('at://' + p.slice(1).join('/'))
      break
    case 'anartia.kelinci.net':
      if (p.length === 4 && b === 'lists' && d === 'members') return at(a, list, c)
      break
    case 'frontpage.fyi':
      if (a === 'post' && p.length === 5 && at(b, post, c))
        return at(d, 'fyi.unravel.frontpage.comment', e)
      break
    case 'blueviewer.pages.dev':
      if (a === 'view') return at(q.get('actor') ?? '', post, q.get('rkey') ?? '')
      break
    case 'blue.mackuba.eu':
      if (a === 'skythread') return at(q.get('author') ?? '', post, q.get('post') ?? '')
      break
    case 'skyview.social': {
      const inner = URL.parse(q.get('url') ?? '')
      if (inner && bluesky.includes(inner.hostname)) return direct(inner, segments(inner.pathname))
      break
    }
    case 'skychat.social':
    case 'swablu.pages.dev':
    case 'klearsky.pages.dev': {
      const [path, query] = u.hash.slice(1).split('?'),
        params = new URLSearchParams(query)
      const [kind, actor, key] = segments(path)
      if (host === 'klearsky.pages.dev') {
        const ref = params.get('uri') ?? params.get('list') ?? params.get('feed')
        if (ref) return parseAt(ref)
        const types = new Map([
          ['list', list],
          ['feed-generators', feed],
          ['starterPacks', pack],
        ])
        if (kind === 'profile') return at(params.get('account') ?? '', types.get(actor))
      } else {
        if (kind === 'profile') return at(actor)
        if (host === 'swablu.pages.dev') return embedded(actor ?? '')
        if (kind === 'thread' && key) return at(actor, post, key)
        if (kind === 'list' || kind === 'feed') return at(actor, kind === 'list' ? list : feed, key)
      }
      break
    }
    case 'popsky.social':
      if (['lists', 'reviews'].includes(a) && q.has('authorDid')) return at(q.get('authorDid')!)
      break
    case 'sea.ata.moe':
    case 'pinksea.art': {
      const reply = decodeURIComponent(u.hash.slice(1)).match(/^(.+)-([a-z2-7]{13})$/)
      if (reply && b === 'oekaki') return at(reply[1], 'com.shinolabs.pinksea.oekaki', reply[2])
      break
    }
    case 'whtwnd.com':
      if (b === 'entries')
        return q.has('rkey') ? at(a, 'com.whtwnd.blog.entry', q.get('rkey')!) : undefined
      if (p.length === 3 && c.startsWith('bafy')) return at(a, 'com.whtwnd.blog.entry', b)
      break
    case 'stream.place':
      if (p.length === 1) return q.has('time') ? undefined : at(q.get('did') ?? a)
      break
  }
  return match(host, p)
}
function segments(path: string) {
  return path.replace(/^\//, '').replace(/\/$/, '').split('/').map(decodeURIComponent)
}
function unique(values: unknown[]) {
  const refs = new Map<string, At>()
  for (const value of values) {
    const ref = parseAt(value)
    if (ref) refs.set(uri(ref), ref)
  }
  if (refs.size > 1) throw new Problem('Multiple AT URIs')
  return refs.values().next().value
}
export async function identify(
  input: string,
  tags: string[],
  net: Lookup,
  allowServer: boolean,
): Promise<{ target?: Target; reverse: boolean }> {
  const text = input.trim()
  if (text.startsWith('at://')) return { target: parseAt(text), reverse: false }
  const u = URL.parse(text)
  if (!u || !['https:', 'http:'].includes(u.protocol) || u.username || u.password)
    return { reverse: false }
  const host = u.hostname,
    p = segments(u.pathname),
    [a, b, c] = p,
    q = u.searchParams
  const path = p.join('/')
  if (explorers.includes(host)) return { target: explorer(path), reverse: true }
  if (a === 'xrpc' && p.length === 2) return { target: xrpc(u, b), reverse: false }
  let target = direct(u, p)
  if (!target) {
    const start = p.findIndex((part) => part === 'at:' || part.startsWith('at://'))
    if (start >= 0) target = embedded(p.slice(start).join('/'))
    target ??= unique([...q.getAll('uri'), ...q.getAll('at_uri')])
  }
  if (target) {
    if (
      host === 'teal.fm' &&
      target.kind === 'record' &&
      target.collection === 'fm.teal.feed.play' &&
      a === 'listen'
    ) {
      const legacy = { ...target, collection: 'fm.teal.alpha.feed.play' }
      if (tags.includes(uri(legacy)) && !tags.includes(uri(target))) target = legacy
      else if (!tags.includes(uri(target))) {
        try {
          await net.read(target)
        } catch (err) {
          if (!(err instanceof Missing)) throw err
          await net.read(legacy)
          target = legacy
        }
      }
    }
    return { target, reverse: false }
  }
  target = unique(tags)
  if (!target && at(a)) {
    if (host === 'whtwnd.com' && p.length === 3 && b === 'entries' && c && !q.has('rkey'))
      target = await net.find(at(a)!.actor, 'com.whtwnd.blog.entry', (v) => v.title === c)
    if (host === 'stream.place' && p.length === 1 && q.has('time')) {
      const actor = at(q.get('did') ?? a)?.actor,
        time = q.get('time')!
      if (actor && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(time) && Number.isFinite(Date.parse(time))) {
        const minute = new Date(time).toISOString().slice(0, 16)
        target = await net.find(
          actor,
          'place.stream.livestream',
          (v) => typeof v.createdAt === 'string' && v.createdAt.startsWith(minute),
        )
      }
    }
    if ((host === 'tangled.org' || host === 'tangled.sh') && b) target = await project(host, p, net)
  }
  if (
    !target &&
    allowServer &&
    u.protocol === 'https:' &&
    u.pathname === '/' &&
    !u.port &&
    !u.search &&
    !u.hash &&
    (host.startsWith('pds.') || host.endsWith('.host.bsky.network')) &&
    validHost(host)
  )
    target = { kind: 'server', host }
  return { target, reverse: false }
}
