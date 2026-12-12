import { api, firefox, load, applyShortcuts } from './browser.ts'
import { declarations } from './page.ts'
import { planAction, type Action } from './plan.ts'

type Tab = chrome.tabs.Tab
type Click = chrome.contextMenus.OnClickData & { bookmarkId?: string }
async function configure() {
  const s = await load()
  const contexts: chrome.contextMenus.ContextType[] = ['page', 'link', 'selection']
  if (firefox) contexts.push('bookmark' as chrome.contextMenus.ContextType)
  await api.contextMenus.removeAll()
  const menu = (id: string, title: string) => api.contextMenus.create({ id, title, contexts })
  menu('PDSls', 'Open with PDSls Redirector')
  if (s.copyUriEnabled) menu('copyATUri', 'Copy AT URI')
  if (s.jetstreamEnabled) menu('Jetstream', 'Open Jetstream')
  await applyShortcuts(s)
}
let updates = Promise.resolve()
function refresh() {
  updates = updates.then(configure).catch(() => report(undefined, 'Check shortcut settings'))
}
api.runtime.onInstalled.addListener(refresh)
api.runtime.onStartup.addListener(refresh)
api.storage.onChanged.addListener((_, area) => {
  if (area === 'sync') refresh()
})
if (firefox) refresh()

let copying = Promise.resolve()
async function write(text: string) {
  if (firefox) return navigator.clipboard.writeText(text)
  const url = api.runtime.getURL('clipboard.html')
  if (!(await chrome.runtime.getContexts({ documentUrls: [url] })).length) {
    await chrome.offscreen.createDocument({
      url,
      reasons: [chrome.offscreen.Reason.CLIPBOARD],
      justification: 'Copy the requested AT URI',
    })
  }
  try {
    if ((await api.runtime.sendMessage({ copy: text })) !== true) throw Error('Clipboard unavailable')
  } finally {
    await chrome.offscreen.closeDocument()
  }
}
function report(tabId: number | undefined, title: string) {
  return Promise.allSettled([
    api.action.setBadgeText({ tabId, text: title ? '!' : '' }),
    api.action.setTitle({ tabId, title: title || 'PDSls Redirector' }),
  ]).then(() => {})
}
async function run(action: Action, tab?: Tab, info?: Click) {
  const tabId = tab?.id
  try {
    let input = info?.selectionText ?? info?.linkUrl ?? info?.pageUrl ?? tab?.url
    const page = !info?.bookmarkId && !info?.selectionText && !info?.linkUrl
    if (info?.bookmarkId) input = (await api.bookmarks.get(info.bookmarkId))[0]?.url
    if (!input) return report(tabId, 'No URL available')
    const s = await load()
    let tags: string[] = [],
      publications: string[] = []
    if (page && tabId !== undefined && /^https?:/.test(input)) {
      try {
        const [frame] = await api.scripting.executeScript({ target: { tabId }, func: declarations })
        if (frame?.result?.url === input) {
          tags = frame.result.tags
          publications = frame.result.publications ?? []
        }
      } catch {
        /* Restricted pages can still use a URL route. */
      }
    }
    const effect = await planAction({ input, tags, publications, action, options: s })
    if (effect.kind === 'none') return report(tabId, effect.reason)
    if (effect.kind === 'copy') {
      copying = copying.catch(() => {}).then(() => write(effect.text))
      await copying
    } else if (s.openInNewTab || tabId === undefined || info?.bookmarkId) {
      await api.tabs.create({ url: effect.url })
    } else {
      const current = await api.tabs.get(tabId)
      if (current.url !== tab?.url) return report(tabId, 'Page changed')
      await api.tabs.update(tabId, { url: effect.url })
    }
    await report(tabId, '')
  } catch {
    return report(tabId, action === 'copy' ? 'Copy failed' : 'Could not open target')
  }
}
api.action.onClicked.addListener((tab) => run('open', tab))
const actions = new Map<string, Action>([
  ['PDSls', 'open'],
  ['copyATUri', 'copy'],
  ['Jetstream', 'stream'],
])
api.contextMenus.onClicked.addListener((info, tab) => {
  const action = actions.get(String(info.menuItemId))
  if (action) return run(action, tab, info)
})
api.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'pdsls-tab' && command !== 'at-uri-copy') return
  return run(
    command === 'pdsls-tab' ? 'open' : 'copy',
    tab ?? (await api.tabs.query({ active: true, currentWindow: true }))[0],
  )
})
