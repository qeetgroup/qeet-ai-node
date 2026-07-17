import { describe, it, expect } from "vitest";
import { recordingClient } from "./helpers/mock-transport";
import { QeetAIClient, QeetAIError, ValidationError } from "@/index";

describe("QeetAIClient", () => {
  it("injects the Bearer Authorization header and prepends the User-Agent", async () => {
    const { client, rec } = recordingClient(`{"modules":[]}`, {
      configOverrides: { userAgent: "myapp/1.0" },
    });
    await client.modules();
    expect(rec.headers.get("authorization")).toBe("Bearer sk_test");
    expect(rec.headers.get("accept")).toBe("application/json");
    expect(rec.headers.get("user-agent")).toMatch(/^myapp\/1\.0 qeet-ai-node\//);
  });

  it("defaults the base URL and trims a trailing slash", () => {
    const def = new QeetAIClient({ apiKey: "sk_test" });
    expect(def.getBaseUrl()).toBe("http://localhost:4401");
    const custom = new QeetAIClient({ apiKey: "sk_test", baseUrl: "https://ai.api.qeet.in/" });
    expect(custom.getBaseUrl()).toBe("https://ai.api.qeet.in");
  });

  it("hits GET /v1/modules", async () => {
    const { client, rec } = recordingClient(`{"modules":[{"id":"identity","status":"ga"}]}`);
    const res = await client.modules();
    expect(rec.method).toBe("GET");
    expect(rec.path).toBe("/v1/modules");
    expect(res.modules[0]?.id).toBe("identity");
  });

  it("does not let a custom header override the reserved Authorization header", async () => {
    const { client, rec } = recordingClient(`{"modules":[]}`, {
      configOverrides: { headers: { authorization: "Bearer sk_fake", "x-trace-id": "trace-123" } },
    });
    await client.modules();
    expect(rec.headers.get("authorization")).toBe("Bearer sk_test");
    expect(rec.headers.get("x-trace-id")).toBe("trace-123");
  });

  it("rejects with a QeetAIError parsed from the nested error envelope", async () => {
    const { client } = recordingClient(`{"error":{"code":"agent_not_found","message":"no such agent"}}`, { status: 404 });
    await expect(client.identity.getAgent("agt_missing")).rejects.toBeInstanceOf(QeetAIError);
    try {
      await client.identity.getAgent("agt_missing");
    } catch (e) {
      const err = e as QeetAIError;
      expect(err.status).toBe(404);
      expect(err.code).toBe("agent_not_found");
      expect(err.message).toBe("no such agent");
      expect(err.isNotFound()).toBe(true);
    }
  });

  it("falls back to raw text + http_<status> for a non-JSON error body", async () => {
    const { client } = recordingClient("bad gateway", { status: 502, headers: { "content-type": "text/plain" } });
    try {
      await client.modules();
      expect.unreachable();
    } catch (e) {
      const err = e as QeetAIError;
      expect(err.status).toBe(502);
      expect(err.code).toBe("http_502");
      expect(err.message).toBe("bad gateway");
    }
  });

  it("validates required fields before sending a request", async () => {
    const client = new QeetAIClient({ apiKey: "sk_test" });
    // @ts-expect-error — deliberately omitting the required name to test validation
    await expect(client.identity.createAgent({})).rejects.toBeInstanceOf(ValidationError);
    // @ts-expect-error — deliberately omitting the required predicate
    await expect(client.memory.writeFact({ entity_id: "ent_1" })).rejects.toBeInstanceOf(ValidationError);
    await expect(client.memory.listFacts("")).rejects.toBeInstanceOf(ValidationError);
  });
});
