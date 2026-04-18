import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { init } from "./index";

const VALID_PK = "pk_test_abc123def456";
const HOST = "https://verify.test.local";
const SESSION_ID = "session_abc";
const CLIENT_SECRET = "kvs_secret";

describe("init", () => {
  it("throws on missing publishableKey", () => {
    // @ts-expect-error deliberate wrong shape
    expect(() => init({})).toThrow(/publishableKey/);
  });

  it("throws on publishableKey that is not pk_test_ / pk_live_", () => {
    expect(() => init({ publishableKey: "sk_live_wrong" })).toThrow(
      /publishableKey/,
    );
    expect(() => init({ publishableKey: "pk_wrong_xyz" })).toThrow(
      /publishableKey/,
    );
  });

  it("accepts a well-formed publishableKey and strips trailing host slash", () => {
    const uniicy = init({ publishableKey: VALID_PK, host: `${HOST}/` });
    expect(uniicy.publishableKey).toBe(VALID_PK);
    expect(uniicy.host).toBe(HOST);
  });
});

describe("mount", () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  it("throws when sessionId is missing", () => {
    const uniicy = init({ publishableKey: VALID_PK, host: HOST });
    expect(() =>
      uniicy.mount(container, {
        sessionId: "",
        clientSecret: CLIENT_SECRET,
      }),
    ).toThrow(/sessionId/);
  });

  it("throws when clientSecret is missing", () => {
    const uniicy = init({ publishableKey: VALID_PK, host: HOST });
    expect(() =>
      uniicy.mount(container, {
        sessionId: SESSION_ID,
        clientSecret: "",
      }),
    ).toThrow(/clientSecret/);
  });

  it("appends an iframe with token, pk, and parent_origin in the URL", () => {
    const uniicy = init({ publishableKey: VALID_PK, host: HOST });
    uniicy.mount(container, {
      sessionId: SESSION_ID,
      clientSecret: CLIENT_SECRET,
    });
    const iframe = container.querySelector("iframe");
    expect(iframe).not.toBeNull();
    const url = new URL(iframe!.src);
    expect(url.origin).toBe(HOST);
    expect(url.pathname).toBe(`/verification/embed/${SESSION_ID}`);
    expect(url.searchParams.get("token")).toBe(CLIENT_SECRET);
    expect(url.searchParams.get("pk")).toBe(VALID_PK);
    expect(url.searchParams.get("parent_origin")).toBe(window.location.origin);
  });

  it("destroy() removes the iframe and the message listener", () => {
    const uniicy = init({ publishableKey: VALID_PK, host: HOST });
    const handle = uniicy.mount(container, {
      sessionId: SESSION_ID,
      clientSecret: CLIENT_SECRET,
    });

    const addSpy = vi.spyOn(window, "addEventListener");
    const removeSpy = vi.spyOn(window, "removeEventListener");

    handle.destroy();

    expect(container.querySelector("iframe")).toBeNull();
    expect(removeSpy).toHaveBeenCalledWith("message", expect.any(Function));
    // sanity: we didn't spuriously re-add
    expect(addSpy).not.toHaveBeenCalled();
  });

  it("ignores messages from a different origin", () => {
    const uniicy = init({ publishableKey: VALID_PK, host: HOST });
    const onReady = vi.fn();
    uniicy.mount(container, {
      sessionId: SESSION_ID,
      clientSecret: CLIENT_SECRET,
      onReady,
    });

    window.dispatchEvent(
      new MessageEvent("message", {
        data: { type: "uniicy:ready", sessionId: SESSION_ID },
        origin: "https://attacker.example",
      }),
    );
    expect(onReady).not.toHaveBeenCalled();
  });

  it("ignores messages for a different sessionId", () => {
    const uniicy = init({ publishableKey: VALID_PK, host: HOST });
    const onReady = vi.fn();
    uniicy.mount(container, {
      sessionId: SESSION_ID,
      clientSecret: CLIENT_SECRET,
      onReady,
    });

    window.dispatchEvent(
      new MessageEvent("message", {
        data: { type: "uniicy:ready", sessionId: "someone_else" },
        origin: HOST,
      }),
    );
    expect(onReady).not.toHaveBeenCalled();
  });

  it("invokes onReady when an origin+session-matched ready message arrives", () => {
    const uniicy = init({ publishableKey: VALID_PK, host: HOST });
    const onReady = vi.fn();
    uniicy.mount(container, {
      sessionId: SESSION_ID,
      clientSecret: CLIENT_SECRET,
      onReady,
    });

    window.dispatchEvent(
      new MessageEvent("message", {
        data: { type: "uniicy:ready", sessionId: SESSION_ID },
        origin: HOST,
      }),
    );
    expect(onReady).toHaveBeenCalledOnce();
  });

  it("updates iframe height on uniicy:resize", () => {
    const uniicy = init({ publishableKey: VALID_PK, host: HOST });
    uniicy.mount(container, {
      sessionId: SESSION_ID,
      clientSecret: CLIENT_SECRET,
    });
    const iframe = container.querySelector("iframe") as HTMLIFrameElement;

    window.dispatchEvent(
      new MessageEvent("message", {
        data: {
          type: "uniicy:resize",
          sessionId: SESSION_ID,
          data: { height: 720 },
        },
        origin: HOST,
      }),
    );

    expect(iframe.style.height).toBe("720px");
    expect(iframe.style.aspectRatio).toBe("");
  });
});
