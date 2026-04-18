# @uniicy/kyc-widget

[![npm version](https://img.shields.io/npm/v/@uniicy/kyc-widget.svg)](https://www.npmjs.com/package/@uniicy/kyc-widget)
[![bundle size](https://img.shields.io/bundlephobia/minzip/@uniicy/kyc-widget)](https://bundlephobia.com/package/@uniicy/kyc-widget)
[![license](https://img.shields.io/npm/l/@uniicy/kyc-widget.svg)](./LICENSE)

Embeddable iframe SDK for the Uniicy KYC verification flow. No React / Vue
peer dependency; vanilla DOM API that you can call from any framework.

## Install

```bash
npm install @uniicy/kyc-widget
# or
pnpm add @uniicy/kyc-widget
# or
bun add @uniicy/kyc-widget
```

## Quickstart

```html
<div id="kyc"></div>

<script type="module">
  import { init } from "@uniicy/kyc-widget";

  // On your backend you called:
  //   POST /api/verification/sessions
  //     Authorization: Bearer sk_live_…
  //   → { sessionId, clientSecret, hostedUrl, expiresAt }
  //
  // You pass `sessionId` and `clientSecret` to the SDK on the client.

  const uniicy = init({
    publishableKey: "pk_live_…",
    // Defaults to https://verify.uniicy.com; override for local dev:
    // host: "http://localhost:4488",
  });

  const widget = uniicy.mount(document.getElementById("kyc"), {
    sessionId: "…",
    clientSecret: "…",
    onReady:    ()   => console.log("iframe ready"),
    onStep:     (s)  => console.log("step", s),
    onComplete: (r)  => console.log("done", r),
    onError:    (e)  => console.error("err", e),
    onCancel:   ()   => console.log("user cancelled"),
  });

  // Tear down when leaving the page:
  // widget.destroy();
</script>
```

## TypeScript

The package ships full `.d.ts` files. Import helper types when you need
them in your own code:

```ts
import {
  init,
  type UniicyMessage,
  type UniicyCompletePayload,
  type UniicyStepPayload,
  type UniicyErrorPayload,
} from "@uniicy/kyc-widget";
```

## Events

| Event             | Payload                                              |
|-------------------|------------------------------------------------------|
| `uniicy:ready`    | `{}`                                                 |
| `uniicy:step`     | `{ step, capturePhase?, reviewStatus? }`             |
| `uniicy:complete` | `{ sessionId, status, decision? }`                   |
| `uniicy:error`    | `{ code, message? }`                                 |
| `uniicy:cancel`   | `{}` — user aborted before reaching completion       |
| `uniicy:resize`   | `{ height }` — SDK grows the iframe automatically    |

Every message uses `window.postMessage`, carries the `sessionId`, and is
targeted to the parent origin the SDK was mounted on. The SDK validates
both `event.origin` and `sessionId` before invoking your callbacks.

## Security

- The SDK **never** mints sessions client-side. `sessionId` + `clientSecret`
  always come from a server-to-server call using your **secret** key
  (`sk_…`) — never ship a secret key in the browser.
- `publishableKey` (`pk_…`) is safe for client bundles; it is only used for
  metadata and billing attribution.
- Inbound `postMessage` events are filtered by the host origin you passed
  to `init({ host })` and by the mounted `sessionId`.
- The SDK creates the iframe with `sandbox="allow-scripts allow-same-origin allow-forms allow-popups"`
  and `allow="camera; microphone; fullscreen; autoplay; clipboard-read; clipboard-write"`.
- Every published build on npm is signed with [npm provenance](https://docs.npmjs.com/generating-provenance-statements)
  from GitHub Actions — look for the "Built and signed on GitHub Actions"
  badge on the package page.

## Release channels

| Tag      | Install                                         | When published                                         |
|----------|-------------------------------------------------|--------------------------------------------------------|
| `latest` | `npm i @uniicy/kyc-widget`                      | When a Changesets "Version Packages" PR merges to main |
| `canary` | `npm i @uniicy/kyc-widget@canary`               | On every push to main                                  |

Use `canary` to test an unreleased fix against your integration; pin
`latest` for production.

## Redirect alternative

If you'd rather redirect the end-user than embed the flow, skip the SDK
entirely and `302 →` the `hostedUrl` returned at session creation; the
user is redirected back to your `returnUrl` (with `?session_id=…&status=…`
appended) when they finish.

## Build from source

```bash
git clone [email protected]:Uniicy/kyc-widget.git
cd kyc-widget
bun install
bun run build
bun run test
```

## Contributing

Open a PR against `main`. If your change is user-observable, run
`bun run changeset` from the repo root and commit the generated file
alongside your patch — see [`.changeset/README.md`](./.changeset/README.md).

## License

MIT © Uniicy — see [LICENSE](./LICENSE).
