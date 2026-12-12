import { api, firefox, load } from './browser.ts'
import { defaults, type Settings } from './settings.ts'

const form = document.querySelector<HTMLFormElement>('#prefs')!
const fields = form.querySelector('fieldset')!
const status = form.querySelector('output')!
const save = form.querySelector<HTMLButtonElement>('[type=submit]')!
const reset = form.querySelector<HTMLButtonElement>('#reset')!
const newTab = form.querySelector<HTMLInputElement>('[name=openInNewTab]')!
document.getElementById(firefox ? 'firefox' : 'chrome')!.hidden = false

// Extension pages cannot navigate to about: or chrome: URLs through a plain link.
declare const browser: { commands: { openShortcutSettings(): Promise<void> } }
document.querySelector<HTMLAnchorElement>('#addons')!.onclick = (event) => {
  event.preventDefault()
  void browser.commands.openShortcutSettings()
}
document.querySelector<HTMLAnchorElement>('#shortcuts')!.onclick = (event) => {
  event.preventDefault()
  void api.tabs.create({ url: 'chrome://extensions/shortcuts' })
}

// Keep focus on the button while the active option moves. Escape cancels the preview.
function picker(id: string) {
  const trigger = document.querySelector<HTMLButtonElement>('#' + id)!
  const list = trigger.nextElementSibling as HTMLElement
  const items = Array.from(list.querySelectorAll<HTMLElement>('[role=option]'))
  const values = items.map((item, i) => {
    item.id = id + '-' + i
    return item.dataset.value ?? item.textContent!
  })
  let selected = 0,
    active = 0
  function select(value: string) {
    selected = values.indexOf(value)
    trigger.textContent = items[selected].textContent
    items.forEach((item, i) => item.setAttribute('aria-selected', String(i === selected)))
  }
  function highlight(index: number) {
    active = Math.max(0, Math.min(index, items.length - 1))
    items.forEach((item, i) => item.classList.toggle('active', i === active))
    trigger.setAttribute('aria-activedescendant', items[active].id)
    items[active].scrollIntoView({ block: 'nearest' })
  }
  function open() {
    list.hidden = false
    const rect = trigger.getBoundingClientRect()
    list.classList.toggle(
      'above',
      innerHeight - rect.bottom < list.offsetHeight + 8 && rect.top > innerHeight - rect.bottom,
    )
    trigger.setAttribute('aria-expanded', 'true')
    highlight(selected)
  }
  function close() {
    list.hidden = true
    trigger.setAttribute('aria-expanded', 'false')
    trigger.removeAttribute('aria-activedescendant')
  }
  function commit(i: number) {
    select(values[i])
    close()
    changed()
  }
  trigger.onclick = () => (list.hidden ? open() : close())
  trigger.onblur = close
  list.onmousedown = (event) => event.preventDefault()
  items.forEach((item, i) => {
    item.onpointermove = () => {
      if (active !== i) highlight(i)
    }
    item.onclick = () => commit(i)
  })
  trigger.onkeydown = (event) => {
    const key = event.key
    if (key === 'Escape' || key === 'Tab') {
      close()
      return
    }
    if (key === 'Enter' || key === ' ') {
      event.preventDefault()
      if (list.hidden) open()
      else commit(active)
      return
    }
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(key)) return
    event.preventDefault()
    if (list.hidden) open()
    if (key === 'Home') highlight(0)
    else if (key === 'End') highlight(items.length - 1)
    else highlight(active + (key === 'ArrowDown' ? 1 : -1))
  }
  return {
    select,
    get value() {
      return values[selected]
    },
  }
}
const viewer = picker('viewer')
const json = picker('json')
let saved: Settings
function current(): Settings {
  return { openInNewTab: newTab.checked, viewer: viewer.value, json: json.value }
}
function changed() {
  status.value = ''
  const draft = current()
  const matches = (s: Settings) =>
    draft.openInNewTab === s.openInNewTab && draft.viewer === s.viewer && draft.json === s.json
  save.disabled = matches(saved)
  reset.disabled = matches(defaults)
}
function render(values: Settings) {
  newTab.checked = values.openInNewTab
  viewer.select(values.viewer)
  json.select(values.json)
  changed()
}
newTab.onchange = changed
reset.onclick = () => render(defaults)
form.onsubmit = async (event) => {
  event.preventDefault()
  if (fields.disabled || save.disabled) return
  const draft = current()
  fields.disabled = true
  try {
    await api.storage.sync.set(draft)
    saved = draft
    changed()
    status.value = 'Saved'
  } catch {
    status.value = 'Could not save settings'
  } finally {
    fields.disabled = false
  }
}
void load()
  .then((values) => {
    saved = values
    render(saved)
    fields.disabled = false
  })
  .catch(() => {
    status.value = 'Could not load settings'
  })
