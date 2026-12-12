# PDSls Redirector

Click the toolbar button to inspect an AT Protocol page in PDSls. Click it on a PDSls record to open the corresponding app. Right-click a link or select a complete URL or AT URI to inspect it without opening the page. Firefox also supports bookmarks.

## Try the builds

- **Chrome or Chromium** — Enable Developer mode on `chrome://extensions`, choose **Load unpacked** and select `dist/chrome/`.
- **Firefox** — Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and select `dist/firefox/manifest.json`. A temporary installation ends on restart. Use a separate profile if you already have the original extension installed.

The builds target Chromium 157+ and Firefox 140+. Both use Manifest V3. The ZIPs are unsigned distribution inputs. The Firefox manifest keeps `pdsls@dreary.dev`. Chrome uses the existing listing's signing identity when distributed through that listing. A local unpacked copy can have a different ID. Both builds reuse saved tab and viewer preferences and migrate the original JSON preferences.

## Controls

| Action | Default |
| --- | --- |
| Open | Toolbar, context menu, Ctrl+Shift+1 |
| Copy AT URI | Context menu, Ctrl+Shift+2 |
| Settings | Right-click the toolbar icon and choose **Settings** |

Firefox also offers preferences in `about:addons` under Extensions → PDSls Redirector → ⋯. For keyboard shortcuts, use [Manage Extension Shortcuts](https://support.mozilla.org/en-US/kb/manage-extension-shortcuts-firefox) in Firefox or `chrome://extensions/shortcuts` in Chrome. Browser shortcuts take precedence over suggested keys.

- **Open in a new tab** is on by default. Same-tab navigation stops if the initiating page changes. Firefox bookmark actions always open a new tab.
- **Bluesky viewer** selects Bluesky, Deer or Parfait for reverse links.
- **Open JSON** defaults to records with no matching viewer. Choose **From PDSls** to open JSON from any PDSls record or **Always** to go straight to the PDS API from either direction. Individual blobs open as files.

Copy resolves handles to verified DIDs. Unsupported web links open the PDSls homepage without forwarding the URL. Copy never substitutes a homepage, server or blob URL. A toolbar **!** means the action could not complete. Hover over it for the reason.

## What works without a site rule

- Selected AT URIs, encoded AT URI paths, `uri` and `at_uri` parameters, and supported XRPC methods.
- Current-page [AT Tags](https://tangled.org/chrisshank.me/at-tags), [Standard.site declarations](https://standard.site/docs/verification/) and alternate AT URI links. This works on custom domains. Try opening a publisher's article before invoking the extension if the slug alone does not identify a record.
- A specific known route wins over unrelated metadata. The extension skips tags when the canonical path appears stale and stops on conflicting declarations. A page's record declaration is a hint. For reverse Standard.site navigation the extension checks the document backlink and, for a publication URI, its path-specific well-known response.

[Generated route catalog](routes.md) lists ordinary patterns and additional hosts. It describes bundled rules, not live availability. Special cases include PDSls, CDN blobs, hash-based clients, Tangled, Streamplace and WhiteWind. The extension checks current and legacy teal.fm play collections when needed. Old title, timestamp and repository-name searches stop after five pages of 100 records, on repeated cursors or on ambiguity. Unknown PDSls collections without a viewer open the corresponding raw API when available.

## Network and permissions

Only user actions trigger page inspection or lookups. The extension reads the top frame through activeTab and scripting. Links, selections and bookmarks never use the referring page's tags. There are no persistent content scripts, analytics or hosted backend.

Opening a direct route usually needs no extension fetch. PDSls receives the target, including the handle if one was supplied. Copy and JSON links can require Bluesky handle resolution, a PLC or did:web document and the account's PDS. Identity responses are cached in memory for one minute. The extension omits credentials and rejects redirects for its fetches. External tabs use normal browser navigation.

There are no required or optional host permissions. Public lookups use normal CORS rules. Servers that block cross-origin reads can prevent identity resolution, record lookups or article verification. The extension will stop if a required check fails.

| Permission | Purpose |
| --- | --- |
| `activeTab`, `scripting` | Read the invoked tab URL and check page metadata on demand |
| `contextMenus` | Offer Open, Copy AT URI and toolbar Settings |
| `storage` | Sync the three settings |
| `clipboardWrite` | Copy after asynchronous resolution, using [direct worker writes in Chrome 157+](https://developer.chrome.com/docs/extensions/reference/api/offscreen) |
| `bookmarks` (Firefox) | [Show actions on bookmarks](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/menus/ContextType) and read the selected bookmark URL |

Firefox also declares browsing activity and website content under its [data consent system](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/) because a lookup can transmit identifiers from URLs, selections and page metadata.

## Develop

Use Bun 1.2.18 or newer and the system `zip` command for packaging.

```sh
bun install --frozen-lockfile
bun run test
bun run package
```

- `bun run build` checks types and builds both directories and the catalog.
- `bun run test` checks types and runs the offline suite, including both packaged backgrounds with simulated browser APIs and 166 migrated Firefox cases with mocked identities and records.
- `bun run live` separately checks the public bsky.app handle, DID document and PDS response and prints CORS headers.
- `bun run package` runs the offline checks and creates versioned ZIPs with manifests at the archive root.

### Add a route

Edit [src/routes.ts](src/routes.ts). Use `add` for forward routes and `pair` for a unique reversible mapping. Use `:actor` for a handle or DID, `:did` for DID-only links and `:key` for the record key. For example, this one mapping supports both directions in both builds.

```ts
pair('grain.social', '/profile/:actor/gallery/:key', 'social.grain.gallery')
```

Add a representative URL and expected result to [tests/plan.test.js](tests/plan.test.js). The suite also generates a match and a near miss per route. Keep unusual input parsing in [src/input.ts](src/input.ts), record-dependent viewers in [src/viewer.ts](src/viewer.ts) and external reads in [src/network.ts](src/network.ts) or [src/standard.ts](src/standard.ts). [planAction](src/plan.ts) returns one effect. Only the browser adapter performs it.

Before distributing, try a real toolbar click, a link and a selection, a denied lookup, a tab change during resolution, a clipboard write and a Firefox bookmark in a disposable profile. Check permissions, listing metadata and Firefox data declarations against the final release.
