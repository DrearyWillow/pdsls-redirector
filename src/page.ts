// Serialized into the top frame on user invocation. Keep this function self-contained.
export function declarations() {
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  const stale = canonical && new URL(canonical.href, location.href).pathname !== location.pathname
  const tags: string[] = [],
    publications: string[] = []
  if (!stale) {
    for (const el of document.head.querySelectorAll(
      'meta[name="at:canonical"],link[rel="site.standard.document"],link[rel~="alternate"],link[rel="site.standard.publication"]',
    )) {
      const value = el.getAttribute('content') ?? el.getAttribute('href')
      if (!value?.startsWith('at://')) continue
      if (
        el.getAttribute('rel') === 'site.standard.document' &&
        !value.includes('/site.standard.document/')
      )
        continue
      if (el.getAttribute('rel') === 'site.standard.publication') publications.push(value)
      else tags.push(value)
    }
  }
  return { url: location.href, tags, publications }
}
