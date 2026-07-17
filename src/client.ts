import { AIService } from "@/ai";
import { DevPlatformService } from "@/devplatform";
import { EvaluationService } from "@/evaluation";
import { GovernanceService } from "@/governance";
import { DEFAULT_AI_BASE_URL, HttpClient } from "@/http";
import { IdentityService } from "@/identity";
import { MemoryService } from "@/memory";
import { WorkflowService } from "@/workflow";
import type { ModuleList, QeetAIConfig, RequestOpts } from "@/types";

/**
 * The Qeet AI API client. Construct it once with `new QeetAIClient(config)` and
 * reuse it; it is safe for concurrent use.
 *
 * Resources are grouped under service properties — `client.identity`,
 * `client.memory`, `client.governance`, `client.evaluation`, `client.workflow`,
 * `client.devPlatform` (all on the Go core `:4401`), and `client.ai` (the
 * Python AI service `:4402`) — plus a `client.modules()` call for the
 * inventory. Every method returns a `Promise<T>` and rejects with a
 * `QeetAIError` on a non-2xx response.
 */
export class QeetAIClient {
  /** Agents, delegations, tokens, machines, and revocations. */
  readonly identity: IdentityService;
  /** Facts, entities, edges, and summaries. */
  readonly memory: MemoryService;
  /** Policies, risk scores, AIBOMs, attestations, threats, DPDP consent (Cluster G). */
  readonly governance: GovernanceService;
  /** Eval runs, outcomes, simulations, observability, usage (Cluster H). */
  readonly evaluation: EvaluationService;
  /** Workflow definitions, runs, triggers, approvals, notify-routes (Cluster F). */
  readonly workflow: WorkflowService;
  /** Developer keys, plugins, marketplace + vetting, usage metering, apps (Cluster I). */
  readonly devPlatform: DevPlatformService;
  /** The Python AI service (:4402): Knowledge, Reasoning, Runtime, Intelligence. */
  readonly ai: AIService;

  private readonly http: HttpClient;
  private readonly aiHttp: HttpClient;

  constructor(config: QeetAIConfig) {
    this.http = new HttpClient(config);
    // The AI service shares the Bearer key/headers/fetch but has its own base
    // URL (defaults to :4402).
    this.aiHttp = new HttpClient({ ...config, baseUrl: config.aiBaseUrl ?? DEFAULT_AI_BASE_URL });

    this.identity = new IdentityService(this.http);
    this.memory = new MemoryService(this.http);
    this.governance = new GovernanceService(this.http);
    this.evaluation = new EvaluationService(this.http);
    this.workflow = new WorkflowService(this.http);
    this.devPlatform = new DevPlatformService(this.http);
    this.ai = new AIService(this.aiHttp);
  }

  /**
   * Returns the Qeet AI module inventory (`GET /v1/modules`) — which platform
   * modules are present and their status.
   */
  modules(opts: RequestOpts = {}): Promise<ModuleList> {
    return this.http.get<ModuleList>("/v1/modules", { signal: opts.signal });
  }

  /** The configured core base URL (trailing slash trimmed). */
  getBaseUrl(): string {
    return this.http.getBaseUrl();
  }

  /** The configured AI-service base URL (trailing slash trimmed). */
  getAiBaseUrl(): string {
    return this.aiHttp.getBaseUrl();
  }
}
