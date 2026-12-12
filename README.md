# PDSls Redirector

Click the toolbar button to inspect an AT Protocol page in PDSls. Click it on a PDSls record to open the corresponding app. Right-click a link or select a complete URL or AT URI to inspect it without opening the page. Firefox also supports bookmarks.

## Try the builds

- **Chrome or Chromium** — Enable Developer mode on `chrome://extensions`, choose **Load unpacked** and select `dist/chrome/`.
- **Firefox** — Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and select `dist/firefox/manifest.json`. A temporary installation ends on restart. Use a separate profile if you already have the original extension installed.

The builds target Chromium 126+ and Firefox 140+. Both use Manifest V3. The ZIPs are unsigned distribution inputs. The Firefox manifest keeps `pdsls@dreary.dev`. Chrome uses the existing listing's signing identity when distributed through that listing. A local unpacked copy can have a different ID. Both builds read the original sync storage keys when available.

## Controls

| Action | Default |
| --- | --- |
| Open | Toolbar, context menu, Ctrl+Shift+1 |
| Copy AT URI | Enable in settings for the context menu and Ctrl+Shift+2 |
| Jetstream | Enable in settings for the context menu |
| Reverse Bluesky links | Bluesky by default, with Deer and Parfait available |
| Unknown link | Open the PDSls homepage without the original URL |

Chrome shortcuts can be changed at `chrome://extensions/shortcuts`. Firefox shortcuts can be edited in settings. Some key combinations may already be in use. Open uses a new tab by default. Same-tab navigation targets the tab that initiated the action and stops if the page changes. Bookmark actions always open a new tab.

**Always open raw data** takes precedence over thread JSON. API preferences only affect Open. Copy resolves handles to verified DIDs and never substitutes a homepage, server or blob URL. A toolbar **!** means the action could not complete. Hover over it for the reason.

## What works without a site rule

- Selected AT URIs, encoded AT URI paths, `uri` and `at_uri` parameters, and supported XRPC methods.
- Current-page [AT Tags](https://tangled.org/chrisshank.me/at-tags), [Standard.site declarations](https://standard.site/docs/verification/) and alternate AT URI links. This works on custom domains. Try opening a publisher's article before invoking the extension if the slug alone does not identify a record.
- A specific known route wins over unrelated metadata. The extension skips tags when the canonical path appears stale and stops on conflicting declarations. A page's record declaration is a hint. For reverse Standard.site navigation the extension checks the document backlink and, for a publication URI, its path-specific well-known response.

[Generated route catalog](routes.md) lists ordinary patterns and additional hosts. It describes bundled rules, not live availability. Special cases include PDSls, CDN blobs, hash-based clients, Tangled, Streamplace and WhiteWind. The extension checks current and legacy teal.fm play collections when needed. Old title, timestamp and repository-name searches stop after five pages of 100 records, on repeated cursors or on ambiguity. Unknown PDSls collections without a viewer open the corresponding raw API when available.

## Network and permissions

Only user actions trigger page inspection or lookups. The extension reads the top frame through activeTab and scripting. Links, selections and bookmarks never use the referring page's tags. There are no persistent content scripts, analytics or hosted backend.

Opening a direct route usually needs no extension fetch. PDSls receives the target, including the handle if one was supplied. Copy, stream filters and API links can require Bluesky handle resolution, a PLC or did:web document and the account's PDS. Identity responses are cached in memory for one minute. The extension omits credentials and rejects redirects for its fetches. External tabs use normal browser navigation.

The manifest requests access to the public Bluesky API, PLC directory and Bluesky-hosted PDSs. If a custom server or article site disallows cross-origin reads, use **Site access** in settings to grant or revoke access to its HTTPS hostname. The broad optional permission allows requesting individual hosts. Clipboard access supports explicit Copy. Chrome uses an offscreen document for this. Firefox requests bookmarks for its bookmark menu.

Forwarding unknown hostnames as possible servers defaults to off for fresh installs. Review that option after an upgrade if you had enabled it previously. Raw URLs and query strings are never sent to a generic link resolver.

## Develop

Use Node.js 24 or newer, npm and the system `zip` command for packaging.

```sh
npm ci
npm test
npm run package
```

- `npm run build` checks types and builds both directories and the catalog from one source tree.
- `npm test` builds and runs the offline suite. It exercises packaged background scripts with simulated browser APIs. The 166 migrated Firefox examples use mocked identities and records. Expectations now preserve handles for ordinary opens, preserve blob CIDs, fix double AT prefixes and Ruthub entry keys, and explicitly enable PDS fallback for the two server examples. The old OAuth query is redacted.
- `npm run live` separately checks the public bsky.app handle, DID document and PDS response. It requires network access.
- `npm run package` runs the offline checks and creates versioned ZIPs with manifests at the archive root.

### Add a route

Edit [src/routes.ts](src/routes.ts). Use `add` for forward routes and `pair` for a unique reversible mapping. Use `:actor` for a handle or DID, `:did` for DID-only links and `:key` for the record key. For example, this one mapping supports both directions in both builds.

```ts
pair('grain.social', '/profile/:actor/gallery/:key', 'social.grain.gallery')
```

Add a representative URL and expected result to [tests/plan.test.js](tests/plan.test.js). The suite also generates a match and a near miss per route. Keep unusual input parsing in [src/input.ts](src/input.ts), record-dependent viewers in [src/viewer.ts](src/viewer.ts) and external reads in [src/network.ts](src/network.ts) or [src/standard.ts](src/standard.ts). [planAction](src/plan.ts) returns one effect. Only the browser adapter performs it.

Before distributing, try a real toolbar click, a link and a selection, a denied lookup, a tab change during resolution, a clipboard write and a Firefox bookmark in a disposable profile. Check permissions, listing metadata and Firefox data declarations against the final release.
