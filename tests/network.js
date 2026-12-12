export const alice = 'did:plc:hx53snho72xoj7zqt5uice4u'
export const bob = 'did:plc:ia76kvnndjutgedggx2ibrem'
export const base = 'https://pds.example.org'
export function fixture({ handles = {}, origins = {}, records = {}, pages = {}, html = {} } = {}) {
  const calls = []
  async function request(url, init) {
    calls.push(url)
    if (init.credentials !== 'omit' || init.redirect !== 'error' || !init.signal)
      throw Error('Unexpected request options')
    if (url in html) return new Response(html[url])
    const u = new URL(url),
      q = u.searchParams
    if (u.pathname.endsWith('resolveHandle')) return Response.json({ did: handles[q.get('handle')] })
    if (u.hostname === 'plc.directory' || u.pathname === '/.well-known/did.json') {
      const id = u.hostname === 'plc.directory' ? u.pathname.slice(1) : 'did:web:' + u.hostname
      const alsoKnownAs = Object.keys(handles)
        .filter((h) => handles[h] === id)
        .map((h) => 'at://' + h)
      return Response.json({
        id,
        alsoKnownAs,
        service: [
          {
            id: '#atproto_pds',
            type: 'AtprotoPersonalDataServer',
            serviceEndpoint: origins[id] ?? base,
          },
        ],
      })
    }
    const prefix = 'at://' + q.get('repo') + '/' + q.get('collection')
    if (u.pathname.endsWith('listRecords'))
      return Response.json(pages[prefix + (q.get('cursor') ?? '')] ?? { records: [] })
    if (u.pathname.endsWith('getRecord')) {
      const uri = prefix + '/' + q.get('rkey')
      return records[uri]
        ? Response.json({ uri, value: records[uri] })
        : new Response(null, { status: 404 })
    }
    throw Error('Unexpected request ' + url)
  }
  return { request, calls }
}
