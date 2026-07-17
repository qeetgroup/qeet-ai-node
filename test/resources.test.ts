import { describe, it, expect } from "vitest";
import { recordingClient } from "./helpers/mock-transport";

describe("identity", () => {
  it("POSTs the create-agent body to /v1/identity/agents", async () => {
    const { client, rec } = recordingClient(`{"id":"agt_1","name":"billing-copilot","status":"active"}`, { status: 201 });
    const agent = await client.identity.createAgent({ name: "billing-copilot", metadata: { team: "finance" } });
    expect(rec.method).toBe("POST");
    expect(rec.path).toBe("/v1/identity/agents");
    expect(rec.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(rec.body)).toEqual({ name: "billing-copilot", metadata: { team: "finance" } });
    expect(agent.id).toBe("agt_1");
    expect(agent.status).toBe("active");
  });

  it("URL-encodes path parameters for lifecycle actions", async () => {
    const { client, rec } = recordingClient(`{"id":"agt/1","status":"suspended"}`);
    await client.identity.suspendAgent("agt/1");
    expect(rec.path).toBe("/v1/identity/agents/agt%2F1/suspend");
  });

  it("passes pagination params on list calls", async () => {
    const { client, rec } = recordingClient(`{"agents":[],"total":0}`);
    await client.identity.listAgents({ limit: 25, offset: 50 });
    expect(rec.path).toBe("/v1/identity/agents");
    expect(rec.query).toContain("limit=25");
    expect(rec.query).toContain("offset=50");
  });

  it("resolves revokeToken on a 204 No Content", async () => {
    const { client, rec } = recordingClient("", { status: 204 });
    await expect(client.identity.revokeToken("tok_1")).resolves.toBeUndefined();
    expect(rec.path).toBe("/v1/identity/tokens/tok_1/revoke");
  });
});

describe("memory", () => {
  it("sends entity_id (and pagination) as query params on listFacts", async () => {
    const { client, rec } = recordingClient(`{"facts":[{"id":"fct_1","predicate":"plan"}],"total":1}`);
    const list = await client.memory.listFacts("ent_1", { limit: 10 });
    expect(rec.path).toBe("/v1/memory/facts");
    expect(rec.query).toContain("entity_id=ent_1");
    expect(rec.query).toContain("limit=10");
    expect(list.facts[0]?.id).toBe("fct_1");
  });

  it("sends entity_id and as_of on listEdges", async () => {
    const { client, rec } = recordingClient(`{"edges":[]}`);
    await client.memory.listEdges({ entity_id: "ent_1", as_of: "2026-07-16T00:00:00Z" });
    expect(rec.path).toBe("/v1/memory/edges");
    expect(rec.query).toContain("entity_id=ent_1");
    expect(rec.query).toContain("as_of=");
  });

  it("POSTs the write-fact body to /v1/memory/facts", async () => {
    const { client, rec } = recordingClient(`{"id":"fct_1"}`, { status: 201 });
    await client.memory.writeFact({ entity_id: "ent_1", predicate: "plan", value: "enterprise", confidence: 0.9 });
    expect(rec.method).toBe("POST");
    expect(rec.path).toBe("/v1/memory/facts");
    expect(JSON.parse(rec.body)).toEqual({ entity_id: "ent_1", predicate: "plan", value: "enterprise", confidence: 0.9 });
  });
});
