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
    viewer:
      data.viewer === 'parfait.social' || data.viewer === 'deer.social' ? data.viewer : defaults.viewer,
  }
}
