export const viewers = ['bsky.app', 'deer.social', 'cope.works', 'parfait.social']
export const defaults = {
  openInNewTab: true,
  json: 'fallback',
  viewer: 'bsky.app',
}
export type Settings = typeof defaults
export function settings(data: Record<string, unknown>): Settings {
  const json = data.json ?? (data.alwaysApi ? 'always' : data.pdslsOpensApi ? 'pdsls' : 'fallback')
  return {
    openInNewTab: typeof data.openInNewTab === 'boolean' ? data.openInNewTab : defaults.openInNewTab,
    json: json === 'always' || json === 'pdsls' ? json : defaults.json,
    viewer: viewers.includes(data.viewer as string) ? (data.viewer as string) : defaults.viewer,
  }
}
