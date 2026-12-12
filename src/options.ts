import { api, firefox, load } from './browser.ts'
import { defaults, settings, type Settings } from './settings.ts'
const form = document.querySelector<HTMLFormElement>('#prefs')!
const status = form.querySelector('output')!
const newTab = form.querySelector<HTMLInputElement>('[name=openInNewTab]')!
const viewer = form.querySelector<HTMLSelectElement>('[name=viewer]')!
const json = form.querySelector<HTMLSelectElement>('[name=json]')!
document.getElementById('firefox')!.hidden = !firefox
document.getElementById('chrome')!.hidden = firefox
function render(values: Settings) {
  newTab.checked = values.openInNewTab
  viewer.value = values.viewer
  json.value = values.json
}
async function save(values: Settings) {
  try {
    await api.storage.sync.set(values)
    render(values)
    status.value = 'Saved'
  } catch {
    status.value = 'Could not save settings'
  }
}
form.oninput = () => {
  status.value = ''
}
form.onsubmit = (e) => {
  e.preventDefault()
  void save(settings({ openInNewTab: newTab.checked, viewer: viewer.value, json: json.value }))
}
document.getElementById('reset')!.onclick = () => save(defaults)
void load().then(render)
