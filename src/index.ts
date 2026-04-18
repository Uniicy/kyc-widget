import {
  isUniicyMessage,
  type UniicyCompletePayload,
  type UniicyErrorPayload,
  type UniicyResizePayload,
  type UniicyStepPayload,
} from "./iframe-bridge";

export type {
  UniicyCompletePayload,
  UniicyErrorPayload,
  UniicyResizePayload,
  UniicyStepPayload,
  UniicyMessage,
  UniicyEventType,
} from "./iframe-bridge";

const DEFAULT_HOST = "https://verify.uniicy.com";
const IFRAME_ALLOW = [
  "camera",
  "microphone",
  "fullscreen",
  "autoplay",
  "clipboard-read",
  "clipboard-write",
].join("; ");

export type MountOptions = {
  /** Per-session client secret returned by POST /api/verification/sessions. */
  clientSecret: string;
  /**
   * Session id returned alongside `clientSecret` at create time. Required so the
   * SDK can build the correct iframe URL.
   */
  sessionId: string;
  onReady?: () => void;
  onStep?: (p: UniicyStepPayload) => void;
  onComplete?: (p: UniicyCompletePayload) => void;
  onError?: (p: UniicyErrorPayload) => void;
  onCancel?: () => void;
  onResize?: (p: UniicyResizePayload) => void;
  /**
   * Fallback aspect ratio used before the embed sends its first
   * `uniicy:resize` message. Defaults to `9/16` (portrait mobile capture).
   * Ignored once a resize message has been received.
   */
  aspectRatio?: number;
};

export type UniicyInitOptions = {
  /** Publishable API key (pk_test_… or pk_live_…). */
  publishableKey: string;
  /**
   * Override the verification app origin. Defaults to `https://verify.uniicy.com`
   * in production; set to `http://localhost:4488` during local development.
   */
  host?: string;
};

export type UniicyInstance = {
  publishableKey: string;
  host: string;
  mount(container: HTMLElement, options: MountOptions): UniicyHandle;
};

export type UniicyHandle = {
  iframe: HTMLIFrameElement;
  destroy(): void;
};

/**
 * Initialises a Uniicy client. Safe to call once on page load; call
 * `instance.mount` to attach the iframe to a DOM node.
 *
 * @example
 *   const uniicy = Uniicy.init({ publishableKey: "pk_live_…" });
 *   uniicy.mount(document.getElementById("kyc")!, {
 *     sessionId: "abc",
 *     clientSecret: "kvs_…",
 *     onComplete: (r) => console.log(r.status),
 *   });
 */
export function init(options: UniicyInitOptions): UniicyInstance {
  if (!options.publishableKey || !/^pk_(test|live)_/.test(options.publishableKey)) {
    throw new Error(
      "Uniicy.init: publishableKey must be a pk_test_… or pk_live_… value",
    );
  }
  const host = (options.host ?? DEFAULT_HOST).replace(/\/+$/, "");

  return {
    publishableKey: options.publishableKey,
    host,
    mount(container, mountOptions) {
      return mountIframe({
        host,
        publishableKey: options.publishableKey,
        container,
        mountOptions,
      });
    },
  };
}

function mountIframe(params: {
  host: string;
  publishableKey: string;
  container: HTMLElement;
  mountOptions: MountOptions;
}): UniicyHandle {
  const { host, publishableKey, container, mountOptions } = params;

  if (!mountOptions.sessionId || !mountOptions.clientSecret) {
    throw new Error(
      "Uniicy.mount: sessionId and clientSecret are required (create them via POST /api/verification/sessions on your backend).",
    );
  }

  const parentOrigin =
    typeof window !== "undefined" ? window.location.origin : "";

  const qs = new URLSearchParams({
    token: mountOptions.clientSecret,
    pk: publishableKey,
  });
  if (parentOrigin) {
    qs.set("parent_origin", parentOrigin);
  }

  const src = `${host}/verification/embed/${encodeURIComponent(
    mountOptions.sessionId,
  )}?${qs.toString()}`;

  const iframe = document.createElement("iframe");
  iframe.src = src;
  iframe.title = "Uniicy KYC verification";
  iframe.setAttribute("allow", IFRAME_ALLOW);
  iframe.setAttribute(
    "sandbox",
    "allow-scripts allow-same-origin allow-forms allow-popups",
  );
  iframe.style.width = "100%";
  iframe.style.border = "0";
  iframe.style.display = "block";
  const ratio = mountOptions.aspectRatio ?? 9 / 16;
  iframe.style.aspectRatio = String(1 / ratio);

  let resizedOnce = false;
  const expectedOrigin = new URL(host).origin;

  const listener = (event: MessageEvent) => {
    if (event.origin !== expectedOrigin) return;
    if (!isUniicyMessage(event.data)) return;
    if (event.data.sessionId !== mountOptions.sessionId) return;

    switch (event.data.type) {
      case "uniicy:ready":
        mountOptions.onReady?.();
        break;
      case "uniicy:step":
        mountOptions.onStep?.(event.data.data);
        break;
      case "uniicy:complete":
        mountOptions.onComplete?.(event.data.data);
        break;
      case "uniicy:error":
        mountOptions.onError?.(event.data.data);
        break;
      case "uniicy:cancel":
        mountOptions.onCancel?.();
        break;
      case "uniicy:resize": {
        const { height } = event.data.data;
        if (Number.isFinite(height) && height > 0) {
          if (!resizedOnce) {
            iframe.style.aspectRatio = "";
            resizedOnce = true;
          }
          iframe.style.height = `${Math.ceil(height)}px`;
        }
        mountOptions.onResize?.(event.data.data);
        break;
      }
    }
  };

  window.addEventListener("message", listener);
  container.appendChild(iframe);

  return {
    iframe,
    destroy() {
      window.removeEventListener("message", listener);
      iframe.remove();
    },
  };
}

/** Namespaced default export for `<script>`-tag UMD usage: `Uniicy.init(...)`. */
export default { init };
