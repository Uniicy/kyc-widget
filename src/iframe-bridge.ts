/**
 * postMessage protocol between the Uniicy KYC embed iframe and the parent
 * window that mounted it. Every outbound message is prefixed with
 * `uniicy:` so the parent can filter unrelated posts easily.
 */

export type UniicyEventType =
  | "uniicy:ready"
  | "uniicy:step"
  | "uniicy:complete"
  | "uniicy:error"
  | "uniicy:cancel"
  | "uniicy:resize";

export type UniicyStepPayload = {
  step: string;
  capturePhase?: string;
  reviewStatus?: string;
};

export type UniicyCompletePayload = {
  sessionId: string;
  status: string;
  decision?: "approved" | "rejected" | "pending_review";
};

export type UniicyErrorPayload = {
  code: string;
  message?: string;
};

export type UniicyResizePayload = {
  /** New preferred iframe height in CSS pixels. */
  height: number;
};

export type UniicyMessage =
  | { type: "uniicy:ready"; sessionId: string }
  | { type: "uniicy:step"; sessionId: string; data: UniicyStepPayload }
  | { type: "uniicy:complete"; sessionId: string; data: UniicyCompletePayload }
  | { type: "uniicy:error"; sessionId: string; data: UniicyErrorPayload }
  | { type: "uniicy:cancel"; sessionId: string }
  | { type: "uniicy:resize"; sessionId: string; data: UniicyResizePayload };

export function isUniicyMessage(v: unknown): v is UniicyMessage {
  if (!v || typeof v !== "object") return false;
  const m = v as { type?: unknown; sessionId?: unknown };
  if (typeof m.sessionId !== "string") return false;
  return (
    m.type === "uniicy:ready" ||
    m.type === "uniicy:step" ||
    m.type === "uniicy:complete" ||
    m.type === "uniicy:error" ||
    m.type === "uniicy:cancel" ||
    m.type === "uniicy:resize"
  );
}
