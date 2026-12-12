chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !message.copy?.startsWith('at://')) return
  const box = document.querySelector('textarea')!
  box.value = message.copy
  box.select()
  respond(document.execCommand('copy'))
  box.value = ''
})
