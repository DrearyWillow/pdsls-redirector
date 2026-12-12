import { record, uri, type At } from './target.ts'
import { field, string, type Lookup } from './network.ts'
import { directViewer } from './routes.ts'
import { tangledViewer } from './tangled.ts'
import { standardViewer } from './standard.ts'

export async function viewer(
  t: At,
  preferred: string,
  net: Lookup,
  request: typeof fetch,
): Promise<string | undefined> {
  const { actor: a, collection: c, key: k } = t
  const direct = directViewer(t, preferred)
  if (direct) return direct
  if (!c || c.startsWith('app.bsky.'))
    return 'https://' + preferred + (preferred === 'parfait.social' ? '/' : '/profile/') + a
  if (c.startsWith('sh.tangled.') || c.startsWith('org.tangled.')) return tangledViewer(t, net)
  if (k) {
    const value = () => net.read(t)
    const parent = async (key: string, type: string) => record(field((await value())[key], 'uri'), type)
    switch (c) {
      case 'site.standard.publication':
      case 'site.standard.document':
        return standardViewer(t, net, request)
      case 'fm.teal.alpha.feed.play':
        return 'https://teal.fm/listen/' + a + '/' + k
      case 'fyi.unravel.frontpage.comment': {
        const p = await parent('post', 'fyi.unravel.frontpage.post')
        return 'https://frontpage.fyi/post/' + p.actor + '/' + p.key + '/' + a + '/' + k
      }
      case 'buzz.bookhive.catalogBook':
        if (/^[\w-]+$/.test(k)) return 'https://bookhive.buzz/books/' + k
        break
      case 'buzz.bookhive.book':
      case 'buzz.bookhive.buzz': {
        const book = c.endsWith('.buzz')
          ? await net.read(await parent('book', 'buzz.bookhive.book'))
          : await value()
        const id = string(book.hiveId)
        if (/^[\w-]+$/.test(id)) return 'https://bookhive.buzz/books/' + id
        break
      }
      case 'live.grayhaze.format.hls': {
        const stream = await net.find(
          a,
          'live.grayhaze.content.stream',
          (v) => field(v.content, 'uri') === uri(t),
        )
        if (stream) return directViewer(stream, preferred)
        break
      }
      case 'live.grayhaze.interaction.chat':
        return directViewer(await parent('stream', 'live.grayhaze.content.stream'), preferred)
      case 'exchange.recipe.comment':
        return (
          'https://recipe.exchange/recipes/' + (await parent('recipe', 'exchange.recipe.recipe')).key
        )
      case 'exchange.recipe.recipe':
        return 'https://recipe.exchange/recipes/' + k
      case 'exchange.recipe.collection':
        return 'https://recipe.exchange/collections/' + k
      case 'app.popsky.review':
      case 'app.popsky.list':
      case 'app.popsky.listItem':
      case 'app.popsky.comment':
      case 'app.popsky.like': {
        const item = ['app.popsky.review', 'app.popsky.list'].includes(c)
          ? t
          : record((await value())[c.endsWith('listItem') ? 'listUri' : 'subjectUri'])
        if (item.collection === 'app.popsky.list' || item.collection === 'app.popsky.review')
          return 'https://popsky.social/' + item.collection.split('.')[2] + '/' + uri(item)
        break
      }
      case 'my.skylights.rel':
        if ((await value()).from === 'skywatched')
          return 'https://skywatched.app/review/' + encodeURIComponent(uri(t))
        break
    }
  }
  const profiles = [
    ['buzz.bookhive', 'bookhive.buzz/profile/'],
    ['live.grayhaze', 'grayhaze.live/'],
    ['li.plonk', 'plonk.li/u/'],
    ['fyi.unravel.frontpage', 'frontpage.fyi/profile/'],
    ['my.skylights', 'skylights.my/profile/'],
    ['social.pinksky', 'pinksky.app/profile/'],
    ['app.popsky', 'popsky.social/profile/'],
    ['place.stream', 'stream.place/', true],
    ['app.skywatched', 'skywatched.app/user/', true],
    ['link.woosh', 'woosh.link/', true],
    ['im.flushing', 'flushes.app/profile/', true],
    ['exchange.recipe', 'recipe.exchange/profiles/', true],
  ] as const
  for (const [prefix, path, handle] of profiles)
    if (c.startsWith(prefix + '.')) return 'https://' + path + (handle ? await net.handle(a) : a)
  if (c.startsWith('blue.place.')) return 'https://place.blue'
  if (c.startsWith('social.psky.')) return 'https://psky.social'
}
