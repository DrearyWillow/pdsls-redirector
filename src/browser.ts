import { settings } from './settings.ts'
declare const browser: typeof chrome & {
  commands: { openShortcutSettings(): Promise<void> }
}
export const firefox = typeof browser !== 'undefined' && 'getBrowserInfo' in browser.runtime
export const api = firefox ? browser : chrome
export const firefoxApi = firefox ? browser : undefined
export async function load() {
  return settings(await api.storage.sync.get(null))
}
