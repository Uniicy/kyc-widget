---
"@uniicy/kyc-widget": minor
---

Initial public release of `@uniicy/kyc-widget` — an embeddable iframe SDK for the Uniicy KYC verification flow.

- `Uniicy.init({ publishableKey })` + `uniicy.mount(el, { sessionId, clientSecret })` API.
- Typed postMessage protocol with `uniicy:ready`, `uniicy:step`, `uniicy:complete`, `uniicy:error`, `uniicy:cancel`, and `uniicy:resize` events.
- Dynamic iframe height driven by the embed's `ResizeObserver` (falls back to a 9:16 aspect ratio before the first resize message).
- Origin pinning: the SDK passes `parent_origin` to the embed, which targets only that origin when posting messages.
- Ships ESM + CJS + `.d.ts`, MIT-licensed, zero runtime dependencies.
- Size: ESM 841 B, CJS 1.09 KB (brotli + minified), well under the 6 KB budget.
