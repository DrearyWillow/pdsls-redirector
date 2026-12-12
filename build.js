import { build } from 'esbuild'
import { readdirSync, mkdirSync, cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { routes } from './src/routes.ts'
import { specialHosts } from './src/input.ts'
import { defaults } from './src/settings.ts'
const { version } = JSON.parse(readFileSync('package.json'))
const icons = Object.fromEntries([16, 32, 48, 64, 128].map((n) => [n, 'icons/icon-' + n + '.png']))
const command = (key, description) => ({ suggested_key: { default: key }, description })
const { packages } = JSON.parse(readFileSync('package-lock.json'))
const notices = Object.entries(packages)
  .filter(([path, pkg]) => path && !pkg.dev)
  .map(([path, pkg]) => {
    const license = readdirSync(path).find((name) => /^LICENSE(\.txt)?$/.test(name))
    return (
      path.split('node_modules/').pop() +
      ' ' +
      pkg.version +
      '\n' +
      readFileSync(path + '/' + license, 'utf8')
    )
  })
  .join('\n\n')
for (const browser of ['chrome', 'firefox']) {
  const ff = browser === 'firefox'
  const manifest = {
    manifest_version: 3,
    name: 'PDSls Redirector',
    version,
    description: 'Inspect AT Protocol links in PDSls, copy AT URIs, and open records in their apps.',
    icons,
    action: { default_icon: icons, default_title: 'PDSls Redirector' },
    permissions: [
      'activeTab',
      'scripting',
      'contextMenus',
      'storage',
      'clipboardWrite',
      ff ? 'bookmarks' : 'offscreen',
    ],
    host_permissions: [
      'https://plc.directory/*',
      'https://public.api.bsky.app/*',
      'https://*.host.bsky.network/*',
    ],
    optional_host_permissions: ['https://*/*'],
    background: ff ? { scripts: ['background.js'] } : { service_worker: 'background.js' },
    ...(ff
      ? {
          browser_specific_settings: {
            gecko: {
              id: 'pdsls@dreary.dev',
              strict_min_version: '140.0',
              data_collection_permissions: { required: ['websiteContent', 'browsingActivity'] },
            },
          },
        }
      : { minimum_chrome_version: '126' }),
    commands: {
      'pdsls-tab': command(defaults.keybinding, 'Open with PDSls Redirector'),
      'at-uri-copy': command(defaults.copyUriKeybind, 'Copy an AT URI'),
    },
    options_ui: { page: 'options.html', open_in_tab: true },
  }
  const outdir = 'dist/' + browser
  rmSync(outdir, { force: true, recursive: true })
  mkdirSync(outdir, { recursive: true })
  cpSync('static', outdir, {
    recursive: true,
    filter: (file) => !ff || !file.endsWith('clipboard.html'),
  })
  writeFileSync(outdir + '/licenses.txt', notices)
  writeFileSync(outdir + '/manifest.json', JSON.stringify(manifest, null, 2) + '\n')
  await build({
    entryPoints: ['src/background.ts', 'src/options.ts', ...(ff ? [] : ['src/clipboard.ts'])],
    bundle: true,
    outdir,
    target: ['chrome126', 'firefox140'],
    legalComments: 'eof',
  })
  if (process.argv.includes('--zip')) {
    const name = 'redirector-' + browser + '-' + version + '.zip'
    rmSync(name, { force: true })
    execFileSync('zip', ['-qr', '../../' + name, '.'], { cwd: outdir, stdio: 'inherit' })
  }
}
const lines = [
  '# URL routes',
  '',
  'Generated with npm run build. A dash means the whole repo. Special routes and links declared in page metadata also work.',
  '',
  'Host | Path | Collection / fixed key',
  '--- | --- | ---',
]
for (const [host, rules] of [...routes].sort(([a], [b]) => a.localeCompare(b)))
  for (const r of rules)
    lines.push(
      [host, '`' + r.path + '`', [r.collection, r.fixedKey].filter(Boolean).join('/') || '–'].join(
        ' | ',
      ),
    )
lines.push(
  '',
  'Additional hosts with special or embedded links include ' + specialHosts.join(', ') + '.',
  '',
)
writeFileSync('routes.md', lines.join('\n'))
