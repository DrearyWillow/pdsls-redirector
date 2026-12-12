import { at, did, record, Problem, type At } from './target.ts'
import { type Lookup, field, string } from './network.ts'
const manifest = 'org.tangled.repo.manifest',
  declaration = 'org.tangled.repo.declaration',
  ticket = 'org.tangled.track.ticket'
async function ownerOf(repo: string, net: Lookup) {
  const m = await net.read(at(repo, manifest, 'self')!)
  const owner = string(field(m.declaration, 'owner')),
    name = string(field(m.declaration, 'name')).toLowerCase()
  const ref = at(owner, declaration, name)
  if (!did(owner) || !ref || (await net.read(ref)).repo !== repo)
    throw new Problem('Unverified repository')
  return { owner, name }
}
export async function project(host: string, parts: string[], net: Lookup) {
  const [actor, slug, section, key] = parts
  const ref = at(actor, declaration, slug.toLowerCase())
  if (!ref) return
  if (host === 'tangled.sh') return net.find(ref.actor, 'sh.tangled.repo', (v) => v.name === slug)
  const id = await net.resolve(ref.actor)
  const repo = string((await net.read({ ...ref, actor: id })).repo)
  if (!did(repo)) throw new Problem('Invalid repository DID')
  const { owner, name } = await ownerOf(repo, net)
  if (owner !== id || name !== ref.key) throw new Problem('Unverified repository')
  if (['issues', 'pulls'].includes(section) && key) {
    if (!/^[a-z2-7]{13}$/.test(key)) throw new Problem('Unsupported ticket key')
    return at(repo, ticket, key)
  }
  return at(repo, manifest, 'self')
}
export async function tangledViewer(t: At, net: Lookup) {
  const { actor, collection: c, key } = t
  if (!key) return
  if (c === declaration) return 'https://tangled.org/' + actor + '/' + key
  if (c === manifest || c === ticket) {
    const { owner, name } = await ownerOf(actor, net)
    const base = 'https://tangled.org/' + owner + '/' + name
    if (c === manifest) return base
    const v = await net.read(t)
    return base + (v.targetBranch ? '/pulls/' : '/issues/') + key
  }
  const base = 'https://tangled.sh/'
  async function repoUrl(ref: At) {
    const name = string((await net.read(ref)).name)
    if (!at(ref.actor, 'sh.tangled.repo', name)) throw new Problem('Invalid repository name')
    return base + ref.actor + '/' + name
  }
  if (c === 'sh.tangled.repo') return repoUrl(t)
  if (c === 'sh.tangled.feed.star')
    return repoUrl(record((await net.read(t)).subject, 'sh.tangled.repo'))
  if (c === 'sh.tangled.feed.follow') {
    const target = at(string((await net.read(t)).subject))
    if (target) return base + target.actor
  }
  if (/^sh\.tangled\.repo\.(issue|pull)(\.comment|\.state)?$/.test(c)) {
    const pull = c.includes('.pull'),
      type = pull ? 'pull' : 'issue'
    const link = c.endsWith(type) ? undefined : (await net.read(t))[type]
    if (!link && !c.endsWith(type)) return base + actor
    const parent = link ? record(link, 'sh.tangled.repo.' + type) : t
    const value = await net.read(parent)
    const id = String(value[type + 'Id'])
    if (!/^\d+$/.test(id)) throw new Problem('Invalid ticket number')
    return (
      (await repoUrl(record(value[pull ? 'targetRepo' : 'repo'], 'sh.tangled.repo'))) +
      '/' +
      type +
      's/' +
      id
    )
  }
  return base + actor
}
