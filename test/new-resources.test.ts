import { describe, it, expect } from "vitest";
import { recordingClient } from "./helpers/mock-transport";
import { QeetAIClient, QeetAIError, ValidationError } from "@/index";

describe("governance", () => {
  it("POSTs the create-policy body to /v1/governance/policies", async () => {
    const { client, rec } = recordingClient(`{"id":"pol_1","effect":"deny","enabled":true}`, { status: 201 });
    const pol = await client.governance.createPolicy({
      name: "no-deepseek",
      effect: "deny",
      action_pattern: "model.route.*",
      when: { all: [{ key: "provider", op: "eq", value: "deepseek" }] },
    });
    expect(rec.method).toBe("POST");
    expect(rec.path).toBe("/v1/governance/policies");
    expect(JSON.parse(rec.body).action_pattern).toBe("model.route.*");
    expect(pol.id).toBe("pol_1");
    expect(pol.effect).toBe("deny");
  });

  it("returns a policy decision from evaluate", async () => {
    const { client, rec } = recordingClient(`{"decision":"deny","matched_policy":"no-deepseek","reason":"blocked"}`);
    const dec = await client.governance.evaluatePolicy({ action: "model.route", context: { provider: "deepseek" } });
    expect(rec.path).toBe("/v1/governance/policies/evaluate");
    expect(dec.decision).toBe("deny");
    expect(dec.reason).toBe("blocked");
  });

  it("sends the status filter on listThreats", async () => {
    const { client, rec } = recordingClient(`{"threats":[{"id":"t1","category":"jailbreak","severity":"high","auto_elevated":true}]}`);
    const list = await client.governance.listThreats({ status: "open" });
    expect(rec.path).toBe("/v1/governance/threats");
    expect(rec.query).toContain("status=open");
    expect(list.threats[0]?.auto_elevated).toBe(true);
  });
});

describe("evaluation", () => {
  it("POSTs cases and reads back the scored run", async () => {
    const { client, rec } = recordingClient(
      `{"run":{"id":"run_1","total_cases":1,"passed_cases":1,"pass_rate":1,"weighted_score":1},"cases":[{"id":"c1","ordinal":0,"passed":true,"score":1}]}`,
      { status: 201 },
    );
    const res = await client.evaluation.createRun({ name: "nightly", cases: [{ expected: "a", actual: "a" }] });
    expect(rec.method).toBe("POST");
    expect(rec.path).toBe("/v1/evaluation/evaluations");
    expect(res.run.weighted_score).toBe(1);
    expect(res.cases[0]?.passed).toBe(true);
  });

  it("links an outcome under the run path", async () => {
    const { client, rec } = recordingClient(`{"id":"out_1","product":"qeet-tasks","metric":"done","value":3}`, { status: 201 });
    const out = await client.evaluation.linkOutcome("run_1", { product: "qeet-tasks", metric: "done", value: 3 });
    expect(rec.path).toBe("/v1/evaluation/evaluations/run_1/outcomes");
    expect(out.value).toBe(3);
  });
});

describe("workflow", () => {
  it("URL-encodes the id on runWorkflow", async () => {
    const { client, rec } = recordingClient(`{"id":"wr_1","status":"awaiting_approval","steps":[]}`, { status: 201 });
    const run = await client.workflow.runWorkflow("wf/1");
    expect(rec.method).toBe("POST");
    expect(rec.path).toBe("/v1/workflow/workflows/wf%2F1/run");
    expect(run.status).toBe("awaiting_approval");
  });

  it("PUTs an updated workflow definition", async () => {
    const { client, rec } = recordingClient(`{"id":"wf_1","version":2}`);
    const wf = await client.workflow.updateWorkflow("wf_1", { name: "x", steps: [{ id: "s1", type: "noop" }] });
    expect(rec.method).toBe("PUT");
    expect(rec.path).toBe("/v1/workflow/workflows/wf_1");
    expect(wf.version).toBe(2);
  });
});

describe("devPlatform", () => {
  it("returns the raw key exactly once from issueKey", async () => {
    const { client, rec } = recordingClient(`{"id":"key_1","key_prefix":"qeet-ai-dev","key":"qeet-ai-dev-SECRET"}`, { status: 201 });
    const res = await client.devPlatform.issueKey({ name: "ci" });
    expect(rec.path).toBe("/v1/devplatform/keys");
    expect(res.key).toBe("qeet-ai-dev-SECRET");
    expect(res.key_prefix).toBe("qeet-ai-dev");
  });

  it("sends the vetting verdict and reads back review + listing", async () => {
    const { client, rec } = recordingClient(
      `{"review":{"id":"rev_1","verdict":"pass"},"listing":{"id":"lst_1","state":"under_review"}}`,
      { status: 201 },
    );
    const res = await client.devPlatform.recordVetting("lst_1", { verdict: "pass" });
    expect(rec.path).toBe("/v1/devplatform/marketplace/listings/lst_1/vetting");
    expect(res.review.verdict).toBe("pass");
    expect(res.listing.state).toBe("under_review");
  });
});

describe("ai (Python service :4402)", () => {
  it("defaults the AI base URL and routes AI calls to :4402", async () => {
    const { client, rec } = recordingClient(`{"entity_id":"ent_1","degraded":false,"source_products":["qeet-mail"],"related_entities":[]}`);
    expect(client.getAiBaseUrl()).toBe("http://localhost:4402");
    const cx = await client.ai.intelligence.context("ent_1");
    expect(rec.origin).toBe("http://localhost:4402");
    expect(rec.path).toBe("/v1/intelligence/context");
    expect(rec.query).toContain("entity_id=ent_1");
    expect(cx.entity_id).toBe("ent_1");
    expect(cx.degraded).toBe(false);
  });

  it("honours an aiBaseUrl override and trims its trailing slash", () => {
    const client = new QeetAIClient({ apiKey: "sk_test", aiBaseUrl: "https://ai.svc.internal/" });
    expect(client.getAiBaseUrl()).toBe("https://ai.svc.internal");
    expect(client.getBaseUrl()).toBe("http://localhost:4401");
  });

  it("sends the text body on reasoning.intent", async () => {
    const { client, rec } = recordingClient(`{"intent":"create_task","confidence":0.82}`);
    const out = await client.ai.reasoning.intent("make me a task");
    expect(rec.path).toBe("/v1/reasoning/intent");
    expect(JSON.parse(rec.body)).toEqual({ text: "make me a task" });
    expect(out.intent).toBe("create_task");
  });

  it("parses the FastAPI {detail:{code,message}} error envelope", async () => {
    const { client } = recordingClient(`{"detail":{"code":"not_found","message":"agent not found"}}`, { status: 404 });
    try {
      await client.ai.runtime.listAgents();
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(QeetAIError);
      const err = e as QeetAIError;
      expect(err.status).toBe(404);
      expect(err.code).toBe("not_found");
      expect(err.message).toBe("agent not found");
      expect(err.isNotFound()).toBe(true);
    }
  });
});

describe("new-group validation", () => {
  it("validates required fields before sending a request", async () => {
    const client = new QeetAIClient({ apiKey: "sk_test" });
    // @ts-expect-error — missing effect
    await expect(client.governance.createPolicy({ name: "x" })).rejects.toBeInstanceOf(ValidationError);
    // @ts-expect-error — missing cases
    await expect(client.evaluation.createRun({ name: "x" })).rejects.toBeInstanceOf(ValidationError);
    await expect(client.workflow.createNotifyRoute({})).rejects.toBeInstanceOf(ValidationError);
    // @ts-expect-error — missing mcp_endpoint
    await expect(client.devPlatform.registerPlugin({ name: "x" })).rejects.toBeInstanceOf(ValidationError);
    // @ts-expect-error — missing query
    await expect(client.ai.knowledge.retrieve({})).rejects.toBeInstanceOf(ValidationError);
    await expect(client.ai.intelligence.context("")).rejects.toBeInstanceOf(ValidationError);
  });
});
