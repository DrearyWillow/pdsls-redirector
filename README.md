# PDSls Redirector

A Chrome and Firefox extension that opens AT Protocol app pages in [PDSls](https://pdsls.dev), and PDSls records back in their apps.

## Usage

| Action      | How                                                    |
| ----------- | ------------------------------------------------------ |
| Redirect    | Toolbar button, right-click menu, or Ctrl+Shift+1      |
| Copy AT URI | Right-click menu, or Ctrl+Shift+2                      |
| Settings    | Right-click the toolbar button and choose **Settings** |

See [routes.md](routes.md) for supported sites.

## Build

Requires [Bun](https://bun.sh) 1.2.18 or newer.

```sh
bun install
bun run build    # unpacked extensions in dist/
bun run test
bun run package
```

To add a site, add a route to [src/routes.ts](src/routes.ts) and a test case to [tests/plan.test.js](tests/plan.test.js).
