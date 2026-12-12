import { settings, type Settings } from './settings.ts'
declare const browser: typeof chrome
export const firefox = typeof browser !== 'undefined' && 'getBrowserInfo' in browser.runtime
export const api = firefox ? browser : chrome
export async function load() {
  return settings(await api.storage.sync.get(null))
}

export async function applyShortcuts(s: Settings) {
  if (!firefox) return
  const commands = api.commands as typeof chrome.commands & {
    update: (spec: { name: string; shortcut: string }) => Promise<void>
  }
  await commands.update({ name: 'pdsls-tab', shortcut: s.keybinding })
  await commands.update({ name: 'at-uri-copy', shortcut: s.copyUriEnabled ? s.copyUriKeybind : '' })
}
