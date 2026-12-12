import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { alice, bob } from './network.js'

const url = 'https://bsky.app/profile/' + alice + '/post/test'
const ref = 'at://' + alice + '/app.bsky.feed.post/test'
const page = { id: 12, url }
const tick = () => new Promise((resolve) => setImmediate(resolve))
function boot(browser) {
  const event = () => ({
    addListener(fn) {
      this.fire = fn
    },
  })
  const ff = browser === 'firefox'
  const effects = [],
    injections = [],
    menus = [],
    titles = [],
    shortcuts = []
  const data = { copyUriEnabled: true, jetstreamEnabled: true }
  const api = {
    action: { onClicked: event(), setTitle: (x) => titles.push(x.title), setBadgeText() {} },
    bookmarks: { get: async () => [{ url }] },
    commands: { onCommand: event(), update: (x) => shortcuts.push(x) },
    contextMenus: {
      onClicked: event(),
      removeAll() {
        menus.length = 0
      },
      create: (x) => menus.push(x),
    },
    runtime: {
      onInstalled: event(),
      onStartup: event(),
      getURL: (path) => 'chrome-extension://test/' + path,
      getContexts: async () => [],
      sendMessage: async (m) => {
        effects.push(m.copy)
        return true
      },
    },
    offscreen: { Reason: { CLIPBOARD: 1 }, createDocument() {}, closeDocument() {} },
    tabs: {
      query: async () => [page],
      create: (x) => effects.push(x.url),
      get: async () => page,
      update: (id, x) => effects.push([id, x.url]),
    },
    scripting: {
      executeScript: async ({ target }) => {
        injections.push(target.tabId)
        return [{ result: { url: page.url, tags: ['at://' + bob] } }]
      },
    },
    storage: { sync: { get: async () => data }, onChanged: event() },
  }
  if (ff) api.runtime.getBrowserInfo = () => {}
  const context = {
    chrome: api,
    browser: api,
    URL,
    URLSearchParams,
    AbortSignal,
    TextDecoder,
    TextEncoder,
    fetch: () => {
      throw Error('Unexpected network')
    },
    navigator: { clipboard: { writeText: (x) => effects.push(x) } },
  }
  vm.runInNewContext(readFileSync('dist/' + browser + '/background.js', 'utf8'), context)
  const click = (menuItemId, params = { linkUrl: url }) =>
    api.contextMenus.onClicked.fire({ menuItemId, pageUrl: 'https://example.org', ...params }, page)
  return { api, effects, injections, menus, shortcuts, titles, data, click }
}
for (const browser of ['chrome', 'firefox']) {
  test(browser + ' packaged actions dispatch once and ignore referring metadata', async () => {
    const { api, click, effects, injections, menus, data, shortcuts } = boot(browser)
    api.runtime.onInstalled.fire()
    await tick()
    assert.equal(menus.length, 3)
    assert.equal(menus[0].contexts.includes('bookmark'), browser === 'firefox')
    await click('PDSls')
    assert.deepEqual(effects.splice(0), ['https://pdsls.dev/' + ref])
    await click('copyATUri')
    assert.deepEqual(effects.splice(0), [ref])
    await click('Jetstream')
    assert.equal(effects.length, 1)
    assert.match(effects.pop(), /streams\?type=jetstream/)
    await click('copyATUri', { selectionText: ' at://' + bob + ' ', linkUrl: url })
    assert.deepEqual(effects.splice(0), ['at://' + bob])
    if (browser === 'firefox') {
      assert.ok(shortcuts.some((x) => x.shortcut === 'Ctrl+Shift+2'))
      await click('copyATUri', { bookmarkId: 'abc' })
      assert.deepEqual(effects.splice(0), [ref])
    }
    assert.deepEqual(injections, [])
    data.copyUriEnabled = data.jetstreamEnabled = false
    api.storage.onChanged.fire({}, 'sync')
    await tick()
    assert.equal(menus.length, 1)
    await api.commands.onCommand.fire('at-uri-copy', page)
    await click('copyATUri')
    await click('Jetstream')
    assert.deepEqual(effects, [])
    await click('PDSls')
    assert.deepEqual(effects, ['https://pdsls.dev/' + ref])
  })
  test(browser + ' toolbar and shortcuts retain originating tab and reject stale metadata', async () => {
    const { data, api, effects, injections, titles } = boot(browser)
    data.openInNewTab = false
    await api.action.onClicked.fire(page)
    assert.deepEqual(effects.splice(0), [[12, 'https://pdsls.dev/' + ref]])
    assert.deepEqual(injections, [12])
    const tab = { url: 'https://unknown.example/article', id: 50 }
    await api.commands.onCommand.fire('at-uri-copy', tab)
    assert.deepEqual(effects, [])
    api.scripting.executeScript = async () => [{ result: { url: tab.url, tags: [ref] } }]
    await api.commands.onCommand.fire('at-uri-copy', tab)
    assert.deepEqual(effects.splice(0), [ref])
    await api.action.onClicked.fire(tab)
    assert.deepEqual(effects, [])
    assert.equal(titles.at(-1), 'Page changed')
  })
}
