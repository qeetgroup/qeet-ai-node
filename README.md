# @qeet-ai/node

[![npm](https://img.shields.io/badge/npm-%40qeet--ai%2Fnode-CB3837?logo=npm)](https://www.npmjs.com/package/@qeet-ai/node)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

The official server-side Node.js/TypeScript SDK for **Qeet AI** — the identity, memory, knowledge, and agent-infrastructure layer for autonomous agents. One client, typed methods across the Go core (`:4401`) — agent **Identity**, agent **Memory**, **Governance** (policy/risk/AIBOM/attestations/threats/DPDP), **Evaluation** (runs/outcomes/simulations/observability/usage), **Workflow** (definitions/runs/triggers/approvals/notify-routes), and the **Developer Platform & Marketplace** — plus the Python **AI service** (`:4402`, `client.ai`): Knowledge, Reasoning, Runtime, and the crown-jewel Cross-Product Contextual Intelligence. Zero third-party runtime dependencies (built-in `fetch` only).

```ts
import { QeetAIClient } from "@qeet-ai/node";

const client = new QeetAIClient({ apiKey: process.env.QEETAI_API_KEY! });

const agent = await client.identity.createAgent({ name: "billing-copilot" });
```

> Request/response field shapes track the OpenAPI specs in `qeet-ai/api/openapi/` (and the AI service's routes); where a schema is still being finalized, free-form fields are typed as the permissive `JsonObject` so new keys don't require an SDK release.

---

## Contents

- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Resource reference](#resource-reference)
- [Error handling](#error-handling)
- [Cancellation](#cancellation)
- [Testing your integration](#testing-your-integration)
- [License](#license)

## Requirements

- **Node.js 18.17+** (uses the built-in global `fetch`).
- A Qeet AI API key. It is sent as `Authorization: Bearer <key>` — a **server-side secret**; never embed it in a browser or other client.

## Installation

```bash
npm install @qeet-ai/node
```

## Quick start

```ts
import { QeetAIClient } from "@qeet-ai/node";

// One client, reused for the lifetime of your process — safe for concurrent
// use. Omit baseUrl to default to http://localhost:4401.
const client = new QeetAIClient({ apiKey: process.env.QEETAI_API_KEY! });

// 1. Register an agent identity.
const agent = await client.identity.createAgent({
  name: "billing-copilot",
  metadata: { team: "finance" },
});

// 2. Give it a memory: an entity and a fact about it.
const entity = await client.memory.createEntity({ type: "customer", name: "Acme Corp" });
await client.memory.writeFact({
  entity_id: entity.id,
  predicate: "plan",
  value: "enterprise",
  confidence: 0.98,
  source: "crm-sync",
});

// 3. Read it back.
const facts = await client.memory.listFacts(entity.id);
console.log(`${entity.name} has ${facts.facts.length} fact(s)`);

// 4. Inspect which platform modules are available.
const mods = await client.modules();
console.log("modules:", mods.modules.length);
```

> [!WARNING]
> **Never** embed an API key in client-side code. This SDK is for servers, workers, and CLIs — it authenticates with a secret Bearer key that must never leave your backend.

## Configuration

`new QeetAIClient(config)` accepts:

| Field | Purpose |
|---|---|
| `apiKey` (**required**) | Sent as `Authorization: Bearer <apiKey>`. |
| `baseUrl` | Overrides the default `http://localhost:4401` (the Go core). A trailing slash is trimmed. |
| `aiBaseUrl` | Overrides the default `http://localhost:4402` (the Python AI service used by `client.ai`). The core `baseUrl` is unaffected. |
| `timeoutMs` | Per-request timeout (default `30_000`). |
| `headers` | Extra headers sent on every request. Cannot override the reserved `Authorization`, `Accept`, `Content-Type`, or `User-Agent`. |
| `userAgent` | Prepended to the SDK's own `User-Agent` (e.g. `"myapp/1.2.0"`) rather than replacing it. |
| `fetch` | Overrides the `fetch` implementation entirely (proxying, mocking in tests). Defaults to the runtime global. |

## Resource reference

Every method returns a `Promise<T>`.

**`client.modules()`** — `GET /v1/modules`, the module inventory.

**`client.identity`** (`/v1/identity`):

| Method | Endpoint |
|---|---|
| `createAgent`, `listAgents`, `getAgent` | `POST`/`GET /agents`, `GET /agents/{id}` |
| `suspendAgent`, `retireAgent` | `POST /agents/{id}/suspend`, `/retire` |
| `createDelegation`, `listDelegations`, `revokeDelegation` | `POST`/`GET /delegations`, `POST /delegations/{id}/revoke` |
| `issueToken`, `introspectToken`, `revokeToken` | `POST /tokens`, `/tokens/introspect`, `/tokens/{id}/revoke` |
| `registerMachine`, `listMachines`, `decommissionMachine` | `POST`/`GET /machines`, `POST /machines/{id}/decommission` |
| `listRevocations` | `GET /revocations` |

**`client.memory`** (`/v1/memory`):

| Method | Endpoint |
|---|---|
| `writeFact`, `listFacts` | `POST /facts`, `GET /facts?entity_id=` |
| `createEntity`, `listEntities`, `getEntity` | `POST`/`GET /entities`, `GET /entities/{id}` |
| `listEdges` | `GET /edges?entity_id=&as_of=` |
| `writeSummary`, `listSummaries` | `POST`/`GET /summaries` |

**`client.governance`** (`/v1/governance`, Cluster G):

| Method | Endpoint |
|---|---|
| `createPolicy`, `listPolicies`, `evaluatePolicy` | `POST`/`GET /policies`, `POST /policies/evaluate` |
| `scoreRisk`, `listRiskScores` | `POST /risk-score`, `GET /risk-scores` |
| `dashboard` | `GET /dashboard` |
| `generateAIBOM`, `listAIBOM`, `getAIBOM` | `POST`/`GET /aibom`, `GET /aibom/{id}` |
| `createAttestation`, `listAttestations` | `POST`/`GET /attestations` |
| `createThreat`, `listThreats` | `POST`/`GET /threats` (`listThreats({ status? })`) |
| `recordConsent`, `listConsent` | `POST`/`GET /dpdp/consent` (`listConsent({ data_subject_id? })`) |

```ts
const dec = await client.governance.evaluatePolicy({
  action: "model.route",
  context: { provider: "deepseek", data_classification: "pii" },
});
console.log(dec.decision, dec.reason); // most-restrictive-wins, fails closed
```

**`client.evaluation`** (`/v1/evaluation`, Cluster H):

| Method | Endpoint |
|---|---|
| `createRun`, `listRuns`, `getRun` | `POST`/`GET /evaluations`, `GET /evaluations/{id}` |
| `linkOutcome`, `listOutcomes`, `outcomeCorrelation` | `POST`/`GET /evaluations/{id}/outcomes`, `GET /outcomes/correlation` |
| `createSimulation`, `listSimulations` | `POST`/`GET /simulations` |
| `observability` | `GET /observability` |
| `ingestUsage`, `listUsage`, `usageSummary` | `POST`/`GET /usage`, `GET /usage/summary` |

```ts
const { run } = await client.evaluation.createRun({
  name: "nightly-agent-eval",
  cases: [{ expected: "42", actual: "42" }],
});
console.log(run.weighted_score); // real computed score, not a proxy
```

**`client.workflow`** (`/v1/workflow`, Cluster F):

| Method | Endpoint |
|---|---|
| `createWorkflow`, `listWorkflows`, `getWorkflow`, `updateWorkflow` | `POST`/`GET /workflows`, `GET`/`PUT /workflows/{id}` |
| `runWorkflow` | `POST /workflows/{id}/run` |
| `listRuns`, `getRun` | `GET /runs`, `GET /runs/{id}` |
| `createTrigger`, `listTriggers` | `POST`/`GET /triggers` |
| `approveGate`, `rejectGate` | `POST /approvals/{id}/approve`, `/reject` |
| `createNotifyRoute`, `listNotifyRoutes` | `POST`/`GET /notify-routes` |

```ts
const run = await client.workflow.runWorkflow(workflowId);
if (run.status === "awaiting_approval") {
  await client.workflow.approveGate(gateId, { decided_by: "owner@example.com" });
}
```

**`client.devPlatform`** (`/v1/devplatform`, Cluster I):

| Method | Endpoint |
|---|---|
| `issueKey`, `listKeys`, `revokeKey` | `POST`/`GET /keys`, `POST /keys/{id}/revoke` |
| `registerPlugin`, `listPlugins`, `getPlugin` | `POST`/`GET /plugins`, `GET /plugins/{id}` |
| `createListing`, `listListings` | `POST`/`GET /marketplace/listings` |
| `submitListingForReview`, `recordVetting`, `listVetting`, `publishListing` | `POST /marketplace/listings/{id}/{submit-for-review,vetting,publish}`, `GET …/vetting` |
| `recordUsageMeter`, `listUsageMeters`, `billingHandoff` | `POST`/`GET /usage-meters`, `POST /billing/handoff` |
| `registerApp`, `listApps` | `POST`/`GET /apps` |
| `discovery` | `GET /` |

```ts
const key = await client.devPlatform.issueKey({ name: "ci" });
console.log(key.key); // raw key — returned exactly once, never stored
```

**`client.ai`** — the Python AI service (`:4402`, override with `aiBaseUrl`):

| Method | Endpoint |
|---|---|
| `ai.knowledge.retrieve`, `ai.knowledge.graph` | `POST /v1/knowledge/retrieve`, `GET /v1/knowledge/architecture` |
| `ai.reasoning.intent` | `POST /v1/reasoning/intent` |
| `ai.runtime.registerAgent`, `ai.runtime.listAgents` | `POST`/`GET /v1/runtime/agents` |
| `ai.intelligence.context` | `GET /v1/intelligence/context?entity_id=` |

```ts
// The crown jewel: one unified, ranked cross-product context for an entity.
const ctx = await client.ai.intelligence.context(entityId);
console.log(ctx.source_products, ctx.fact_count, ctx.related_entities?.length);
```

List methods on the core services accept an optional `{ limit?, offset? }`. `listFacts(entityId, params?)` takes the entity ID first; `listEdges({ entity_id, as_of? })` takes an object. Governance list methods take no pagination; `listThreats`/`listConsent` take an optional filter object.

## Error handling

A non-2xx response rejects with a `QeetAIError` carrying the HTTP `status`, `code`, and `message` from the `{"error":{"code","message"}}` envelope. Client-side validation of required fields rejects with a `ValidationError` (a subclass) before a request is sent, and transport-level failures reject with a `NetworkError`.

```ts
import { QeetAIError } from "@qeet-ai/node";

try {
  await client.identity.getAgent(id);
} catch (err) {
  if (err instanceof QeetAIError) {
    if (err.isNotFound()) {
      // handle 404
    }
    console.error(`qeet ai error ${err.code} (status ${err.status}): ${err.message}`);
  }
  throw err;
}
```

Predicates: `isUnauthorized()` (401), `isForbidden()` (403), `isNotFound()` (404), `isConflict()` (409), `isRateLimited()` (429).

## Cancellation

Every method accepts an `AbortSignal` as its final argument (`{ signal }`) — the Node analogue of Go's `context.Context`.

```ts
const ac = new AbortController();
setTimeout(() => ac.abort(), 2000);
await client.identity.listAgents({ signal: ac.signal });
```

## Testing your integration

The client accepts a `fetch` override, so you can stub the transport with no network. See [`test/`](test/) for the recording-client helper used to verify request shaping and error decoding.

## License

[MIT](LICENSE) © Qeet Group
