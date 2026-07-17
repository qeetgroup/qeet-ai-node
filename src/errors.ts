/**
 * Thrown for every failed API call. Inspect `status`/`code`, or use the `is*`
 * predicates. Unlike the Go SDK (which returns `(result, error)` tuples), the
 * Node SDK follows JS convention: every method returns a `Promise<T>` and
 * rejects with a `QeetAIError` on failure.
 *
 * Qeet AI uses a nested error envelope — `{"error":{"code":"…","message":"…"}}`
 * — which this type carries directly. `status` is the HTTP status code (0 for a
 * transport-level failure that never reached the server).
 */
export class QeetAIError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;

  constructor(params: { status: number; code: string; message: string; requestId?: string }) {
    super(params.message);
    this.name = "QeetAIError";
    this.status = params.status;
    this.code = params.code;
    this.requestId = params.requestId;
    Object.setPrototypeOf(this, QeetAIError.prototype);
  }

  /** The request failed authentication (401). */
  isUnauthorized(): boolean {
    return this.status === 401;
  }

  /** The API key lacked permission for the call (403). */
  isForbidden(): boolean {
    return this.status === 403;
  }

  /** The addressed resource does not exist (404). */
  isNotFound(): boolean {
    return this.status === 404;
  }

  /** A state conflict, e.g. acting on an already-retired agent (409). */
  isConflict(): boolean {
    return this.status === 409;
  }

  /** The request was throttled (429). */
  isRateLimited(): boolean {
    return this.status === 429;
  }

  override toString(): string {
    const req = this.requestId ? `, request ${this.requestId}` : "";
    return `QeetAIError: ${this.message} (status ${this.status}, code "${this.code}"${req})`;
  }
}

/** Thrown when the request never reached the server (DNS, TCP, TLS, abort). */
export class NetworkError extends QeetAIError {
  constructor(message: string, cause?: unknown) {
    super({ status: 0, code: "network_error", message });
    this.name = "NetworkError";
    this.cause = cause;
    Object.setPrototypeOf(this, NetworkError.prototype);
  }
}

/** Thrown by client-side validation before a request is ever sent. */
export class ValidationError extends QeetAIError {
  constructor(field: string, message: string) {
    super({ status: 0, code: "validation_error", message });
    this.name = "ValidationError";
    this.field = field;
    Object.setPrototypeOf(this, ValidationError.prototype);
  }

  readonly field: string;
}

/**
 * Maps a non-2xx response body to a `QeetAIError`. It understands two envelopes:
 * the Go core's nested `{"error":{"code","message"}}` and the Python AI
 * service's FastAPI `{"detail": …}` (either a `{"code","message"}` object or a
 * bare string). It degrades gracefully: a body that is not JSON (a proxy's
 * HTML/text error page) still yields a usable error from the trimmed raw text,
 * and a missing code falls back to `http_<status>`.
 */
export function parseErrorBody(status: number, body: string, requestId?: string): QeetAIError {
  let code = "";
  let message = "";
  try {
    const env = JSON.parse(body) as {
      error?: { code?: string; message?: string };
      detail?: { code?: string; message?: string } | string;
    };
    code = env.error?.code ?? "";
    message = env.error?.message ?? "";
    // FastAPI (:4402) nests under "detail": an HTTPException dict detail is a
    // {code,message} object; a plain-string detail is the message.
    if (!code && !message && env.detail !== undefined) {
      if (typeof env.detail === "string") {
        message = env.detail;
      } else if (env.detail) {
        code = env.detail.code ?? "";
        message = env.detail.message ?? "";
      }
    }
  } catch {
    // non-JSON body (e.g. an HTML/text error page from a proxy) — fall through
  }
  if (!message) message = body.trim();
  if (!message) message = `request failed with status ${status}`;
  if (!code) code = `http_${status}`;
  return new QeetAIError({ status, code, message, requestId });
}

/** Fails fast on a missing required string argument. */
export function required(field: string, value: string | undefined | null): void {
  if (!value) throw new ValidationError(field, `${field} is required`);
}
