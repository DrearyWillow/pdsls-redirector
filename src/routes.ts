import { at, type At } from './target.ts'
export const post = 'app.bsky.feed.post',
  list = 'app.bsky.graph.list',
  feed = 'app.bsky.feed.generator',
  pack = 'app.bsky.graph.starterpack'
export const bluesky = [
  'bsky.app',
  'main.bsky.dev',
  'langit.pages.dev',
  'tokimekibluesky.vercel.app',
  'akari.blue',
  'deer.social',
  'zeppelin.social',
  'smol.life',
]
const clients = [
  'skylight.social',
  'anisota.net',
  'blacksky.community',
  'catsky.social',
  'cope.works',
  'impro.social',
  'lea.ac',
  'mu.social',
  'northsky.app',
  'reddwarf.app',
  'witchsky.app',
]
type Rule = { host: string; path: string; collection?: string; fixedKey?: string }
export const routes = new Map<string, Rule[]>()
const inverse = new Map<string, Rule>()
const listings = new Map<string, Rule>()
function add(hosts: string | string[], path: string, collection?: string, fixedKey?: string) {
  for (const host of [hosts].flat()) {
    const rules = routes.get(host) ?? []
    if (rules.some((r) => r.path === path)) throw Error('Duplicate route ' + host + path)
    rules.push({ host, path, collection, fixedKey })
    routes.set(host, rules)
  }
}
// Only these canonical rules are reversible. Aliases use add().
// A path with no key or fixed key is the page for a whole collection.
function pair(host: string, path: string, collection: string, fixedKey?: string) {
  const map = fixedKey || path.includes(':key') ? inverse : listings
  if (map.has(collection)) throw Error('Duplicate viewer ' + collection)
  map.set(collection, { host, path, collection, fixedKey })
  add(host, path, collection, fixedKey)
}
for (const [path, c] of [
  ['/profile/:actor/post/:key', post],
  ['/profile/:actor/feed/:key', feed],
  ['/profile/:actor/lists/:key', list],
  ['/starter-pack/:actor/:key', pack],
]) {
  pair('bsky.app', path, c)
  add(bluesky.slice(1), path, c)
  add('parfait.social', path.replace('/profile', ''), c)
}
add(
  [
    ...bluesky,
    ...clients,
    'grain.social',
    'delve.town',
    'semble.so',
    'teal.fm',
    'rocksky.app',
    'flushes.app',
    'pinkleap.app',
    'pinksky.app',
    'aturi.to',
  ],
  '/profile/:actor',
)
add(clients, '/profile/:actor/post/:key', post)
add([...bluesky, 'parfait.social'], '/start/:actor/:key', pack)
add(
  [
    'parfait.social',
    'psky.co',
    'woosh.link',
    'clearsky.app',
    'supercoolclient.pages.dev',
    'account.info',
    'anartia.kelinci.net',
    'aglais.pages.dev',
    'stream.place',
    'tangled.org',
    'tangled.sh',
  ],
  '/:actor',
)
add('supercoolclient.pages.dev', '/:actor/post/:key', post)
pair('sprk.so', '/post/:did/:key', 'so.sprk.feed.post')
pair('sprk.so', '/profile/:actor', 'so.sprk.actor.profile', 'self')
pair('grain.social', '/profile/:actor/gallery/:key', 'social.grain.gallery')
pair('delve.town', '/profile/:actor/post/:key', 'town.delve.feed.post')
pair('semble.so', '/profile/:actor/collections/:key', 'network.cosmik.collection')
for (const kind of ['annotation', 'bookmark', 'collection', 'highlight', 'note'])
  pair('margin.at', '/:actor/' + kind + '/:key', 'at.margin.' + kind)
for (const kind of ['song', 'album', 'artist', 'scrobble'])
  pair('rocksky.app', '/:did/' + kind + '/:key', 'app.rocksky.' + kind)
add('rocksky.app', '/:did/track/:key', 'app.rocksky.song')
pair('teal.fm', '/listen/:did/:key', 'fm.teal.feed.play')
add('aturi.to', '/profile/:actor/post/:key', post)
add('blento.app', '/:actor', 'app.blento.card')
add('sifa.id', '/p/:actor')
add('popfeed.social', '/profile/:actor', 'social.popfeed.actor.profile', 'self')
pair('ref.sonasky.app', '/profile/:actor/:key', 'app.sonasky.ref')
add('standard-reader.app', '/a/:actor/:key', 'site.standard.document')
add('standard-reader.app', '/u/:actor')
pair('atprofile.com', '/:actor', 'com.atprofile.beta.profile', 'self')
pair('atproto.camp', '/:actor/:key', 'blue.badge.collection')
add('bookhive.buzz', '/profile/:actor', 'buzz.bookhive.book')
add('clearsky.app', '/:actor/history', post)
add('clearsky.app', '/:actor/blocking', 'app.bsky.graph.block')
pair('frontpage.fyi', '/post/:actor/:key', 'fyi.unravel.frontpage.post')
add('frontpage.fyi', '/profile/:actor', 'fyi.unravel.frontpage.post')
pair('grayhaze.live', '/:actor', 'live.grayhaze.actor.channel', 'self')
pair('grayhaze.live', '/:actor/:key', 'live.grayhaze.content.stream')
add('internect.info', '/did/:actor')
pair('linkat.blue', '/:actor', 'blue.linkat.board', 'self')
add('myb.zeu.dev', '/p/:actor')
add('myb.zeu.dev', '/p/:actor/stats')
add('myb.zeu.dev', '/p/:actor/:key', post)
add('useouranos.app', '/dashboard/user/:actor')
add('useouranos.app', '/dashboard/user/:actor/post/:key', post)
pair('pastesphere.link', '/user/:actor/snippet/:key', 'link.pastesphere.snippet')
pair('pastesphere.link', '/user/:actor', 'link.pastesphere.snippet')
pair('pinboards.jeroba.xyz', '/profile/:actor/board/:key', 'xyz.jeroba.tags.tag')
pair('pinksea.art', '/:actor/oekaki/:key', 'com.shinolabs.pinksea.oekaki')
add('sea.ata.moe', '/:actor/oekaki/:key', 'com.shinolabs.pinksea.oekaki')
pair('pinksea.art', '/:actor', 'com.shinolabs.pinksea.oekaki')
add('sea.ata.moe', '/:actor', 'com.shinolabs.pinksea.oekaki')
add('plonk.li', '/u/:actor')
pair('popsky.social', '/profile/:actor/reviews', 'app.popsky.review')
pair('popsky.social', '/profile/:actor/lists', 'app.popsky.list')
add('popsky.social', '/profile/:actor')
add('recipe.exchange', '/profiles/:actor')
pair('ruthub.com', '/kb/:actor', 'com.ruthub.kanban', 'default')
pair('ruthub.com', '/p/:actor/:key', 'com.ruthub.entry')
pair('ruthub.com', '/blog/:actor', 'com.ruthub.entry')
for (const p of ['at', 'rut']) add('ruthub.com', '/' + p + '/:actor')
pair('skyblur.uk', '/post/:actor/:key', 'uk.skyblur.post')
add('skylights.my', '/profile/:actor', 'my.skylights.rel')
add('skywatched.app', '/user/:actor')
pair('smokesignal.events', '/:actor', 'events.smokesignal.app.profile', 'self')
pair('smokesignal.events', '/:actor/:key', 'events.smokesignal.calendar.event')
pair('whtwnd.com', '/:actor/:key', 'com.whtwnd.blog.entry')
pair('whtwnd.com', '/:actor', 'com.whtwnd.blog.entry')
for (const name of ['curation-lists', 'moderation-lists'])
  add('aglais.pages.dev', '/:actor/' + name + '/:key', list)
const anartia = 'anartia.kelinci.net'
for (const [name, c] of [
  ['packs', pack],
  ['lists', list],
  ['feeds', feed],
]) {
  add(anartia, '/:actor/' + name, c)
  add(anartia, '/:actor/' + name + '/:key', c)
}
for (const name of ['media', 'with_replies']) add(anartia, '/:actor/' + name)
add([anartia, 'aglais.pages.dev'], '/:actor/:key', post)

export function match(host: string, parts: string[]) {
  for (const rule of routes.get(host) ?? []) {
    const pattern = rule.path.slice(1).split('/')
    if (pattern.length !== parts.length || !pattern.every((p, i) => p.startsWith(':') || p === parts[i]))
      continue
    const actor = parts[pattern.indexOf(':actor')] ?? parts[pattern.indexOf(':did')]
    if (pattern.includes(':did') && !actor.startsWith('did:')) return
    return at(actor, rule.collection, rule.fixedKey ?? parts[pattern.indexOf(':key')])
  }
}
export const reversible = () => [...inverse.values(), ...listings.values()]
export function directViewer(t: At, viewer: string) {
  if (t.kind === 'repo') return
  const rule = (t.key ? inverse : listings).get(t.collection)
  if (!rule || (rule.fixedKey && rule.fixedKey !== t.key)) return
  const host = rule.host === 'bsky.app' ? viewer : rule.host
  const path = host === 'parfait.social' ? rule.path.replace('/profile', '') : rule.path
  return 'https://' + host + path.replace(/:actor|:did/, t.actor).replace(':key', t.key ?? '')
}
