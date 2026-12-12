export const defaults = {
  openInNewTab: true,
  alwaysOpen: true,
  pdsFallback: false,
  alwaysApi: false,
  pdslsOpensApi: false,
  getPostThread: false,
  replyCount: 0,
  parentCount: 0,
  copyUriEnabled: false,
  jetstreamEnabled: false,
  keybinding: 'Ctrl+Shift+1',
  copyUriKeybind: 'Ctrl+Shift+2',
  viewer: 'bsky.app',
}
export type Settings = typeof defaults
export function settings(data: Record<string, unknown>): Settings {
  const out = { ...defaults }
  for (const [key, value] of Object.entries(defaults)) {
    const input = data[key]
    if (typeof value === 'number')
      Object.assign(out, { [key]: Math.max(0, Math.min(1000, Math.trunc(Number(input) || 0))) })
    else if (typeof input === typeof value) Object.assign(out, { [key]: input })
  }
  if (!['bsky.app', 'parfait.social', 'deer.social'].includes(out.viewer)) out.viewer = defaults.viewer
  return out
}
