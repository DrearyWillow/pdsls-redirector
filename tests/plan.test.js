import test from 'node:test'
import assert from 'node:assert/strict'
import { planAction } from '../src/plan.ts'
import { routes, post } from '../src/routes.ts'
import { settings } from '../src/settings.ts'
import { declarations } from '../src/page.ts'
import { alice, bob, base, fixture } from './network.js'
const home = 'https://pdsls.dev',
  ref = 'at://' + alice + '/' + post + '/test'
const options = { copyUriEnabled: true, jetstreamEnabled: true, alwaysOpen: false }
const bsky = 'https://bsky.app/profile/' + alice + '/post/test'
const nav = (url) => ({ kind: 'navigate', url })
async function offline(input, config = {}) {
  const { request, calls } = fixture()
  const effect = await planAction({ input, options, ...config }, request)
  assert.deepEqual(calls, [])
  return effect
}
for (const [host, rules] of routes)
  for (const { path, collection, fixedKey } of rules) {
    const url = 'https://' + host + path.replace(/:actor|:did/, alice).replace(':key', 'test')
    const expected = [
      'at://' + alice,
      collection,
      fixedKey ?? (path.includes(':key') ? 'test' : undefined),
    ]
      .filter(Boolean)
      .join('/')
    test(host + path, async () => {
      assert.deepEqual(
        await offline(url, { tags: host === 'teal.fm' ? [expected] : [] }),
        nav(home + '/' + expected),
      )
      assert.equal(
        (
          await offline(
            host.startsWith('tangled.')
              ? 'https://' + host + '/invalid'
              : url + '/unrecognized/extra/further',
          )
        ).kind,
        'none',
      )
    })
  }
test('collection-specific rules and inverse mappings', async () => {
  for (const [url, col] of [
    ['sprk.so/post/' + alice, 'so.sprk.feed.post'],
    ['delve.town/profile/' + alice + '/post', 'town.delve.feed.post'],
    ['grain.social/profile/' + alice + '/gallery', 'social.grain.gallery'],
    ['rocksky.app/' + alice + '/song', 'app.rocksky.song'],
    ['margin.at/' + alice + '/note', 'at.margin.note'],
    ['semble.so/profile/' + alice + '/collections', 'network.cosmik.collection'],
    ['bsky.app/profile/' + alice + '/post', post],
  ]) {
    const page = 'https://' + url + '/test',
      pds = home + '/at://' + alice + '/' + col + '/test'
    assert.deepEqual(await offline(page, { tags: [ref] }), nav(pds))
    assert.deepEqual(await offline(pds), nav(page))
  }
  assert.deepEqual(
    await offline(home + '/' + ref, { options: { viewer: 'parfait.social' } }),
    nav('https://parfait.social/' + alice + '/post/test'),
  )
})
test('one decoding pass and explicit references', async () => {
  for (const input of [
    ref,
    'https://aturi.to/explore/' + alice + '/' + post + '/test',
    'https://at.syu.is/at/' + alice + '/' + post + '/test',
    'https://sprk.so/watch?uri=' + encodeURIComponent(ref),
    'https://example.org/a/' + encodeURIComponent(ref),
    'https://atproto.at/uri/' + ref,
    bsky + '/quotes',
    bsky.replace(alice, encodeURIComponent(alice)),
  ]) {
    assert.deepEqual(await offline(input, { action: 'copy' }), { kind: 'copy', text: ref })
  }
  for (const prefix of ['https://pds.ls/', home + '/']) {
    for (const suffix of [
      ref,
      encodeURIComponent(ref),
      ref.replace('at://', 'at%3A/').replace(alice, encodeURIComponent(alice)),
    ]) {
      assert.deepEqual(await offline(prefix + suffix), nav(bsky))
    }
  }
})
test('invalid or ambiguous inputs never copy or guess', async () => {
  for (const input of [
    'at://at://' + alice,
    ref + '/more',
    'at://' + alice + '/blob/foo',
    'at://' + alice + '/bad/nsid',
    'javascript:alert(1)',
    home + '/streams',
    home + '/jetstream',
    home + '/spaces/a',
    'https://bsky.app.evil.example/profile/' + alice + '/post/test',
    bsky + '/other',
    bsky + '%2Fa',
    bsky + '%',
    'https://example.org/?uri=' + encodeURIComponent(encodeURIComponent(ref)),
    'https://sprk.so/post/alice.example/test',
    'https://margin.at/' + alice + '/other/test',
  ]) {
    assert.equal((await offline(input, { action: 'copy' })).kind, 'none', input)
  }
  assert.equal((await offline('https://example.org/', { tags: [ref, 'at://' + bob] })).kind, 'none')
  assert.deepEqual(await offline('https://example.org/', { tags: [ref, ref] }), nav(home + '/' + ref))
  assert.deepEqual(
    await offline('https://example.org/?secret=abc', { options: { pdsFallback: true } }),
    nav(home + '/example.org'),
  )
  assert.equal(
    (
      await offline('https://example.org/', {
        options: { ...options, pdsFallback: true },
        action: 'copy',
      })
    ).kind,
    'none',
  )
})
test('current page declarations ignore stale canonical paths and non-AT links', () => {
  const tags = ['https://example.org', ref].map((v) => ({
    getAttribute: (k) => (k === 'href' ? v : null),
  }))
  globalThis.location = new URL('https://example.org/blog/post')
  globalThis.document = { querySelector: () => null, head: { querySelectorAll: () => tags } }
  try {
    assert.deepEqual(declarations().tags, [ref])
    document.querySelector = () => ({ href: 'https://example.org/old' })
    assert.deepEqual(declarations().tags, [])
  } finally {
    delete globalThis.document
    delete globalThis.location
  }
})
test('settings, thread JSON and Jetstream are independent', async () => {
  const s = settings({ ...options, getPostThread: true, replyCount: '12', parentCount: -1 })
  assert.deepEqual(
    await offline(bsky, { options: s }),
    nav(
      'https://public.api.bsky.app/xrpc/app.bsky.feed.getPostThread?uri=' +
        ref +
        '&depth=12&parentHeight=0',
    ),
  )
  assert.deepEqual(await offline(bsky, { options: { ...s, alwaysApi: true }, action: 'copy' }), {
    kind: 'copy',
    text: ref,
  })
  assert.deepEqual(
    await offline(bsky, { options: s, action: 'stream' }),
    nav(home + '/streams?type=jetstream&dids=' + encodeURIComponent(alice) + '&collections=' + post),
  )
  assert.deepEqual(
    await planAction({ input: bsky, options: { alwaysApi: true } }, fixture().request),
    nav(base + '/xrpc/com.atproto.repo.getRecord?repo=' + alice + '&collection=' + post + '&rkey=test'),
  )
  assert.deepEqual(
    await offline('https://bsky.app/profile/alice.example', { tags: [ref] }),
    nav(home + '/at://alice.example'),
  )
})
test('verify handles and reject mismatched or non-HTTPS servers', async () => {
  const input = bsky.replace(alice, 'alice.example')
  const handles = { 'alice.example': alice }
  const mock = fixture({ handles })
  assert.deepEqual(await planAction({ input, options, action: 'copy' }, mock.request), {
    kind: 'copy',
    text: ref,
  })
  assert.equal(mock.calls.length, 2)
  for (const origin of [
    'http://example.org',
    'https://example.org@host.test',
    'https://127.0.0.1',
    'https://host.test/path',
  ]) {
    const res = await planAction(
      { input, options: { alwaysApi: true } },
      fixture({ handles, origins: { [alice]: origin } }).request,
    )
    assert.equal(res.kind, 'none')
  }
  const res = await planAction({ input, options, action: 'copy' }, async () =>
    Response.json({ did: alice, id: alice, alsoKnownAs: ['at://bob.example'] }),
  )
  assert.equal(res.kind, 'none')
})
test('Tangled verifies ownership, uses ticket DID and reuses lookups', async () => {
  const owner = 'at://' + alice + '/org.tangled.repo.declaration/proj',
    repo = 'at://' + bob + '/org.tangled.repo.manifest/self'
  const records = { [owner]: { repo: bob }, [repo]: { declaration: { owner: alice, name: 'Proj' } } }
  const input = 'https://tangled.org/' + alice + '/Proj/issues/3lzq4w5qk2c2a'
  const mock = fixture({ records })
  assert.deepEqual(
    await planAction({ input }, mock.request),
    nav(home + '/at://' + bob + '/org.tangled.track.ticket/3lzq4w5qk2c2a'),
  )
  assert.equal(mock.calls.length, 4)
  records[repo].declaration.name = 'else'
  assert.equal((await planAction({ input }, fixture({ records }).request)).kind, 'none')
})
test('legacy play checked by key only when required', async () => {
  const input = 'https://teal.fm/listen/' + alice + '/test',
    legacy = 'at://' + alice + '/fm.teal.alpha.feed.play/test'
  assert.deepEqual(await offline(input, { tags: [legacy] }), nav(home + '/' + legacy))
  const mock = fixture({ records: { [legacy]: {} } })
  assert.deepEqual(await planAction({ input }, mock.request), nav(home + '/' + legacy))
  assert.equal(mock.calls.length, 3)
})
test('Standard.site checks both publication path and document backlink', async () => {
  const pub = 'at://' + bob + '/site.standard.publication/pub',
    doc = 'at://' + alice + '/site.standard.document/article'
  const records = { [pub]: { url: 'https://example.org/news' }, [doc]: { site: pub, path: '/story' } }
  const url = 'https://example.org/news/story'
  const html = {
    'https://example.org/.well-known/site.standard.publication/news': pub,
    [url]: '<link rel="site.standard.document" href="' + doc + '">',
  }
  const input = home + '/' + doc
  assert.deepEqual(await planAction({ input }, fixture({ records, html }).request), nav(url))
  html[url] = '<link rel="site.standard.document" href="' + pub + '">'
  assert.equal((await planAction({ input }, fixture({ records, html }).request)).kind, 'none')
})
test('bounded scans reject duplicate titles and repeated cursors', async () => {
  const input = 'https://whtwnd.com/' + alice + '/entries/Title',
    prefix = 'at://' + alice + '/com.whtwnd.blog.entry'
  const row = { uri: prefix + '/key', value: { title: 'Title' } }
  for (const second of [{ records: [row] }, { records: [], cursor: 'x' }]) {
    const mock = fixture({
      pages: { [prefix]: { records: [row], cursor: 'x' }, [prefix + 'x']: second },
    })
    assert.equal((await planAction({ input }, mock.request)).kind, 'none')
    assert.equal(mock.calls.length, 3)
    assert.ok(!mock.calls[1].includes('cursor='))
  }
})
test('publication hints require a matching host, path and well-known response', async () => {
  const pub = 'at://' + alice + '/site.standard.publication/news'
  const input = 'https://blog.example.org/news'
  const records = { [pub]: { url: input } }
  const html = { 'https://blog.example.org/.well-known/site.standard.publication/news': pub }
  const config = { input, publications: [pub] }
  assert.deepEqual(await planAction(config, fixture({ records, html }).request), nav(home + '/' + pub))
  assert.equal(
    (await planAction({ ...config, input: input + '/other' }, fixture({ records, html }).request)).kind,
    'none',
  )
})
