import { Parser } from 'htmlparser2'
import { https, Problem, record, uri, type At } from './target.ts'
import { string, type Lookup } from './network.ts'

// Never execute an author's HTML or follow a redirect while confirming a backlink.
export async function publication(site: At, net: Lookup, request: typeof fetch) {
  const url = https(string((await net.read(site)).url))
  if (url.search || url.hash) throw new Problem('Invalid publication URL')
  const check = new URL('/.well-known/site.standard.publication' + url.pathname.replace(/\/$/, ''), url)
  if ((await download(check, request)).trim() !== uri(site)) throw new Problem('Unverified publication')
  return url
}
async function download(url: URL, request: typeof fetch) {
  const res = await request(url.href, {
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(6000),
    referrerPolicy: 'no-referrer',
  })
  if (!res.ok || !res.body) throw new Problem('Cannot check backlink')
  const reader = res.body.getReader(),
    decoder = new TextDecoder()
  let text = ''
  try {
    while (text.length < 2000000) {
      const { done, value } = await reader.read()
      if (done) return text + decoder.decode()
      text += decoder.decode(value, { stream: true })
    }
    throw new Problem('Page too large')
  } finally {
    await reader.cancel()
  }
}
export async function standardViewer(t: At, net: Lookup, request: typeof fetch) {
  if (t.collection === 'site.standard.publication') return (await publication(t, net, request)).href
  const doc = await net.read(t),
    site = string(doc.site)
  const base = site.startsWith('at://')
    ? await publication(record(site, 'site.standard.publication'), net, request)
    : https(site)
  const path = string(doc.path)
  if (!path.startsWith('/') || base.search || base.hash) throw new Problem('Invalid document path')
  const url = https(base.href.replace(/\/$/, '') + path)
  const links = new Set<string>()
  const parser = new Parser({
    onopentag(name, attrs) {
      if (name === 'link' && attrs.rel === 'site.standard.document') links.add(attrs.href)
    },
  })
  parser.end(await download(url, request))
  if (links.size !== 1 || !links.has(uri(t))) throw new Problem('Unverified document')
  return url.href
}
