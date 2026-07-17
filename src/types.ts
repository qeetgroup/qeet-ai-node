/**
 * A free-form JSON object. Several request and response fields carry
 * forward-compatible, schema-flexible data (labels, metadata, claims) and are
 * typed as `JsonObject` so new keys added by the API don't require an SDK
 * release. The precise shapes track the OpenAPI specs in `qeet-ai/api/openapi/`.
 */
export type JsonObject = Record<string, unknown>;

/**
 * Configures the client. `apiKey` is required and is sent as
 * `Authorization: Bearer <apiKey>` — a server-side secret; never embed it in
 * browser/client-side code.
 */
export interface QeetAIConfig {
  apiKey: string;

  /**
   * Overrides the default `http://localhost:4401`. Qeet AI has no hosted
   * deployment yet, so the default points at the conventional local dev port.
   */
  baseUrl?: string;

  /**
   * Overrides the default AI-service base URL (`http://localhost:4402`) used by
   * `client.ai` — the Python service hosting Knowledge, Reasoning, Runtime, and
   * Cross-Product Contextual Intelligence. The core `baseUrl` is unaffected.
   */
  aiBaseUrl?: string;

  /** Per-request timeout in milliseconds (default 30_000). */
  timeoutMs?: number;

  /**
   * Sent on every request — an escape hatch for tracing headers or
   * forward-compatible options. Cannot override the reserved Authorization,
   * Accept, Content-Type, or User-Agent headers.
   */
  headers?: Record<string, string>;

  /**
   * Prepended to the SDK's own User-Agent string (e.g. "myapp/1.2.0") rather
   * than replacing it, so API-side observability can still attribute traffic to
   * this SDK version.
   */
  userAgent?: string;

  /**
   * Overrides the fetch implementation entirely (custom proxying, mocking in
   * tests, undici Agent config, etc.). Defaults to the runtime global `fetch`.
   */
  fetch?: typeof fetch;
}

/** Per-call options accepted as the final argument of every resource method — currently just cancellation, the Node analogue of Go's `context.Context`. */
export interface RequestOpts {
  signal?: AbortSignal;
}

/** Common pagination parameters accepted by the list endpoints. */
export interface ListParams extends RequestOpts {
  /** Caps the page size. Omit for the server default. */
  limit?: number;
  /** Skips this many items from the start of the result set. */
  offset?: number;
}

/** One entry in the Qeet AI module inventory (`GET /v1/modules`). */
export interface Module {
  id: string;
  name?: string;
  status?: string;
  version?: string;
  description?: string;
}

/** The response of `client.modules()`. */
export interface ModuleList {
  modules: Module[];
}
