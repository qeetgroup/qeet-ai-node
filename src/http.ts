import { NetworkError, parseErrorBody } from "@/errors";
import { SDK_VERSION } from "@/version";
import type { QeetAIConfig } from "@/types";

export const DEFAULT_BASE_URL = "http://localhost:4401";
export const DEFAULT_AI_BASE_URL = "http://localhost:4402";
const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_RESPONSE_BYTES = 4 << 20; // 4 MiB

/** Identifies the SDK, its version, and the runtime — e.g. "qeet-ai-node/0.1.0 node/v22.9.0 (darwin/arm64)". */
export function userAgent(): string {
  return `qeet-ai-node/${SDK_VERSION} node/${process.version} (${process.platform}/${process.arch})`;
}

/** Query parameter values — `undefined`/`null` entries are omitted. */
export type QueryParams = Record<string, string | number | boolean | undefined | null>;

export interface RequestOptions {
  query?: QueryParams;
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * The shared HTTP execution engine every resource service holds a reference to:
 * Bearer-auth injection, JSON (de)serialization, typed errors, and per-request
 * timeouts. Safe to share across concurrent calls.
 */
export class HttpClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly headers: Record<string, string>;
  private readonly ua: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: QeetAIConfig) {
    this.apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.headers = config.headers ?? {};
    this.ua = config.userAgent ? `${config.userAgent} ${userAgent()}` : userAgent();
    this.fetchImpl = config.fetch ?? fetch;
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  get<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", path, opts);
  }

  post<T>(path: string, body?: unknown, opts: Omit<RequestOptions, "body"> = {}): Promise<T> {
    return this.request<T>("POST", path, { ...opts, body });
  }

  async request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, opts.query);
    const hasBody = opts.body !== undefined && opts.body !== null;

    // Client-wide headers first, then the reserved headers below, which always
    // win (a custom Authorization can never override the configured API key).
    const headers: Record<string, string> = {
      ...this.headers,
      authorization: `Bearer ${this.apiKey}`,
      accept: "application/json",
      "user-agent": this.ua,
    };
    if (hasBody) headers["content-type"] = "application/json";

    const controller = new AbortController();
    const onAbort = () => controller.abort();
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        method,
        headers,
        body: hasBody ? JSON.stringify(opts.body) : undefined,
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") throw err;
      throw new NetworkError(err instanceof Error ? err.message : String(err), err);
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    }

    return this.readResponse<T>(res);
  }

  private async readResponse<T>(res: Response): Promise<T> {
    if (res.status === 204) return undefined as T;
    const requestId = res.headers.get("x-request-id") ?? undefined;
    const buf = await res.arrayBuffer();
    const capped = buf.byteLength > MAX_RESPONSE_BYTES ? buf.slice(0, MAX_RESPONSE_BYTES) : buf;
    const text = Buffer.from(capped).toString("utf-8");

    if (res.status >= 300) {
      throw parseErrorBody(res.status, text, requestId);
    }
    if (!text) return undefined as T;
    try {
      return JSON.parse(text) as T;
    } catch (err) {
      throw parseErrorBody(res.status, `decode response: ${(err as Error).message}`, requestId);
    }
  }
}

/** Joins `baseUrl` + `path`, appending `query` as a URL-encoded query string. */
export function buildUrl(baseUrl: string, path: string, query?: QueryParams): string {
  const url = new URL(path.replace(/^\//, ""), baseUrl + "/");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}
