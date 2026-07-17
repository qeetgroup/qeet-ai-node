import { QeetAIClient } from "@/client";
import type { QeetAIConfig } from "@/types";

/** One recorded HTTP call made by the client under test. */
export interface RequestRecord {
  method: string;
  path: string;
  query: string;
  body: string;
  headers: Headers;
  /** The request origin (scheme + host + port), e.g. "http://localhost:4402". */
  origin: string;
}

export interface RecordingClientOptions {
  status?: number;
  headers?: Record<string, string>;
  configOverrides?: Partial<QeetAIConfig>;
}

/**
 * Builds a `QeetAIClient` whose `fetch` is replaced with a stub that records the
 * single request made and always resolves with `response`. No network is
 * touched.
 */
export function recordingClient(response: string, opts: RecordingClientOptions = {}): { client: QeetAIClient; rec: RequestRecord } {
  const rec: RequestRecord = { method: "", path: "", query: "", body: "", headers: new Headers(), origin: "" };

  const fetchStub = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input.toString());
    rec.method = init?.method ?? "GET";
    rec.path = url.pathname;
    rec.query = url.search;
    rec.origin = url.origin;
    rec.body = typeof init?.body === "string" ? init.body : "";
    rec.headers = new Headers(init?.headers as Record<string, string>);
    const status = opts.status ?? 200;
    // 204/205/304 are null-body statuses — the Response constructor rejects a
    // (even empty-string) body for them.
    const nullBody = status === 204 || status === 205 || status === 304;
    return new Response(nullBody ? null : response, {
      status,
      headers: { "content-type": "application/json", ...opts.headers },
    });
  }) as typeof fetch;

  const client = new QeetAIClient({ apiKey: "sk_test", fetch: fetchStub, ...opts.configOverrides });
  return { client, rec };
}
