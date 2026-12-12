import { api, firefox, load, applyShortcuts } from './browser.ts'
import { defaults, settings, type Settings } from './settings.ts'
import { validHost } from './target.ts'
const form = document.querySelector<HTMLFormElement>('#prefs')!
const status = form.querySelector('output')!
const control = (name: string) => form.elements.namedItem(name) as HTMLInputElement
document.getElementById('bindings')!.hidden = !firefox
document.getElementById('chrome')!.hidden = firefox
function render(values: Settings) {
  for (const [name, value] of Object.entries(values)) {
    if (typeof value === 'boolean') control(name).checked = value
    else control(name).value = String(value)
  }
  dependencies()
}
function dependencies() {
  const raw = control('alwaysApi').checked
  control('getPostThread').disabled = control('pdslsOpensApi').disabled = raw
  control('parentCount').disabled = control('replyCount').disabled =
    raw || !control('getPostThread').checked
  control('copyUriKeybind').disabled = !control('copyUriEnabled').checked
}
form.oninput = () => {
  status.value = ''
  dependencies()
}
async function save(values: Settings) {
  try {
    await applyShortcuts(values)
    await api.storage.sync.set(values)
    render(values)
    status.value = 'Saved'
  } catch {
    if (firefox)
      await load()
        .then(applyShortcuts)
        .catch(() => {})
    status.value = 'Could not save. Check shortcuts.'
  }
}
form.onsubmit = (e) => {
  e.preventDefault()
  const data = Object.entries(defaults).map(([name, v]) => [
    name,
    typeof v === 'boolean' ? control(name).checked : control(name).value.trim(),
  ])
  void save(settings(Object.fromEntries(data)))
}
document.getElementById('reset')!.onclick = () => save(defaults)
const hosts = document.querySelector<HTMLFormElement>('#hosts')!,
  access = document.querySelector<HTMLOutputElement>('#access')!
async function list() {
  const ul = document.querySelector('ul')!
  ul.replaceChildren()
  const required = api.runtime.getManifest().host_permissions ?? []
  for (const origin of (await api.permissions.getAll()).origins ?? []) {
    if (required.includes(origin)) continue
    const li = document.createElement('li'),
      button = document.createElement('button')
    button.textContent = 'Remove'
    button.onclick = async () => {
      await api.permissions.remove({ origins: [origin] })
      await list()
    }
    li.append(origin, button)
    ul.append(li)
  }
}
hosts.onsubmit = async (e) => {
  e.preventDefault()
  const host = hosts.querySelector('input')!.value.trim().toLowerCase()
  if (!validHost(host)) {
    access.value = 'Enter a hostname without a path.'
    return
  }
  try {
    const ok = await api.permissions.request({ origins: ['https://' + host + '/*'] })
    access.value = ok ? 'Access granted' : 'Access denied'
    await list()
  } catch {
    access.value = 'Could not grant access'
  }
}
void load().then(render)
void list()
