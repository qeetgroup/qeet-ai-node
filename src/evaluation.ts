import { required } from "@/errors";
import type { HttpClient } from "@/http";
import type { JsonObject, ListParams, RequestOpts } from "@/types";

// ---------------------------------------------------------------------------
// Evaluation runs (Module 43)
// ---------------------------------------------------------------------------

/** One scored case in a `CreateRunInput`. */
export interface CaseInput {
  /** The case input (recorded, not scored). */
  input?: string;
  /** The expected output. Required. */
  expected: string;
  /** The produced output. Required. */
  actual: string;
  /** The case's relative weight in the run's weighted_score. */
  weight?: number;
  /** Per-case override: exact | normalized | numeric. */
  match_mode?: string;
}

/** The body of `evaluation.createRun`. */
export interface CreateRunInput {
  /** Labels the run. Required. */
  name: string;
  agent_id?: string;
  agent_version?: string;
  /** Run default: exact | normalized | numeric (default normalized). */
  match_mode?: string;
  /** Numeric-match tolerance. */
  tolerance?: number;
  /** Optional baseline proxy metrics (latency_ms, cost_usd, …). */
  proxy_metrics?: JsonObject;
  /** The cases to score; at least one is required. */
  cases: CaseInput[];
}

/** A scored evaluation run with its aggregate metrics. */
export interface EvaluationRun {
  id: string;
  tenant_id?: string;
  name?: string;
  agent_id?: string | null;
  agent_version?: string;
  match_mode?: string;
  tolerance?: number;
  total_cases: number;
  passed_cases: number;
  /** passed / total (unweighted) */
  pass_rate: number;
  /** sum(weight*score) / sum(weight) */
  weighted_score: number;
  proxy_metrics?: JsonObject;
  status?: string;
  created_at?: string;
}

/** A scored case within an evaluation run. */
export interface Case {
  id: string;
  tenant_id?: string;
  evaluation_run_id?: string;
  ordinal: number;
  input?: string;
  expected?: string;
  actual?: string;
  weight?: number;
  match_mode?: string;
  passed: boolean;
  /** 0..1 */
  score: number;
  created_at?: string;
}

/** Pairs a run with its per-case verdicts. */
export interface RunWithCases {
  run: EvaluationRun;
  cases: Case[];
}

/** The response of `evaluation.listRuns`. */
export interface EvaluationRunList {
  runs: EvaluationRun[];
}

// ---------------------------------------------------------------------------
// Business outcomes (Module 43.1)
// ---------------------------------------------------------------------------

/** The body of `evaluation.linkOutcome`. */
export interface LinkOutcomeInput {
  /** The originating product (e.g. "qeet-tasks"). Required. */
  product: string;
  /** The downstream metric (e.g. "tasks_auto_completed"). Required. */
  metric: string;
  /** The observed downstream outcome value. Required. */
  value: number;
  /** 0..1 — distinguishes "occurred" from "caused by this action". */
  attributed_confidence?: number;
  /** Defaults to now. */
  observed_at?: string;
}

/** A real downstream business outcome linked to a run. */
export interface Outcome {
  id: string;
  tenant_id?: string;
  evaluation_run_id?: string;
  product?: string;
  metric?: string;
  value: number;
  attributed_confidence?: number | null;
  observed_at?: string;
  created_at?: string;
}

/** The response of `evaluation.listOutcomes`. */
export interface OutcomeList {
  outcomes: Outcome[];
}

/** The score-vs-outcome correlation across linked runs. */
export interface CorrelationSummary {
  sample_size: number;
  /** Pearson correlation coefficient, -1..1 (0 when < 2 points). */
  coefficient: number;
  interpretation: string;
}

// ---------------------------------------------------------------------------
// Simulations (Module 44)
// ---------------------------------------------------------------------------

/** The body of `evaluation.createSimulation`. */
export interface CreateSimulationInput {
  /** The stored eval set to gate on. Required. */
  evaluation_run_id: string;
  /** The weighted score below which promotion is blocked. Required. */
  threshold: number;
  agent_id?: string;
  agent_version?: string;
}

/** A recorded pre-deployment gate verdict. */
export interface Simulation {
  id: string;
  tenant_id?: string;
  evaluation_run_id?: string | null;
  agent_id?: string | null;
  agent_version?: string;
  threshold: number;
  score: number;
  passed: boolean;
  /** pass | block */
  gate?: string;
  created_at?: string;
}

/** The response of `evaluation.listSimulations`. */
export interface SimulationList {
  simulations: Simulation[];
}

// ---------------------------------------------------------------------------
// Observability (Module 45)
// ---------------------------------------------------------------------------

/** The in-process aggregate observability snapshot. */
export interface Observability {
  run_count: number;
  avg_pass_rate: number;
  avg_weighted_score: number;
  simulation_count: number;
  blocked_gates: number;
  recent_runs: EvaluationRun[];
}

// ---------------------------------------------------------------------------
// Cost & usage analytics (Module 46)
// ---------------------------------------------------------------------------

/** The body of `evaluation.ingestUsage`. */
export interface IngestUsageInput {
  agent_id?: string;
  /** The provider (e.g. "anthropic"). Required. */
  model_provider: string;
  model?: string;
  tokens_in?: number;
  tokens_out?: number;
  /** Cost in micros (integer money, never a float). */
  cost_micros?: number;
  /** Defaults to now. */
  occurred_at?: string;
}

/** One metered model call. */
export interface UsageRecord {
  id: string;
  tenant_id?: string;
  agent_id?: string | null;
  model_provider?: string;
  model?: string;
  tokens_in: number;
  tokens_out: number;
  cost_micros: number;
  occurred_at?: string;
  created_at?: string;
}

/** The response of `evaluation.listUsage`. */
export interface UsageList {
  usage: UsageRecord[];
}

/** A per-provider usage rollup. */
export interface ProviderUsage {
  provider: string;
  records: number;
  tokens_in: number;
  tokens_out: number;
  cost_micros: number;
}

/** A per-agent usage rollup. */
export interface AgentUsage {
  agent_id: string;
  records: number;
  tokens_in: number;
  tokens_out: number;
  cost_micros: number;
}

/** Aggregates usage into totals plus per-provider/per-agent breakdowns. */
export interface UsageSummary {
  total_records: number;
  total_tokens_in: number;
  total_tokens_out: number;
  total_cost_micros: number;
  by_provider: ProviderUsage[];
  by_agent: AgentUsage[];
}

/**
 * The Qeet AI Evaluation & Observability API (`/v1/evaluation`, Cluster H):
 * outcome-grounded evaluation runs, business-outcome linking and correlation,
 * the CI/CD pre-deployment simulation gate, the in-process observability
 * rollup, and cost/usage analytics.
 */
export class EvaluationService {
  constructor(private readonly http: HttpClient) {}

  // Runs --------------------------------------------------------------------

  /** Creates and scores an evaluation run (`POST /v1/evaluation/evaluations`). */
  async createRun(input: CreateRunInput, opts: RequestOpts = {}): Promise<RunWithCases> {
    required("name", input.name);
    if (!input.cases || input.cases.length === 0) required("cases", "");
    return this.http.post<RunWithCases>("/v1/evaluation/evaluations", input, { signal: opts.signal });
  }

  /** Lists evaluation runs, most recent first (`GET /v1/evaluation/evaluations`). */
  async listRuns(params: ListParams = {}): Promise<EvaluationRunList> {
    return this.http.get<EvaluationRunList>("/v1/evaluation/evaluations", {
      query: { limit: params.limit, offset: params.offset },
      signal: params.signal,
    });
  }

  /** Fetches a run with its scored cases (`GET /v1/evaluation/evaluations/{id}`). */
  async getRun(id: string, opts: RequestOpts = {}): Promise<RunWithCases> {
    required("id", id);
    return this.http.get<RunWithCases>(`/v1/evaluation/evaluations/${encodeURIComponent(id)}`, { signal: opts.signal });
  }

  // Outcomes ----------------------------------------------------------------

  /** Links a business outcome to a run (`POST /v1/evaluation/evaluations/{id}/outcomes`). */
  async linkOutcome(runId: string, input: LinkOutcomeInput, opts: RequestOpts = {}): Promise<Outcome> {
    required("id", runId);
    required("product", input.product);
    required("metric", input.metric);
    return this.http.post<Outcome>(`/v1/evaluation/evaluations/${encodeURIComponent(runId)}/outcomes`, input, { signal: opts.signal });
  }

  /** Lists a run's linked business outcomes (`GET /v1/evaluation/evaluations/{id}/outcomes`). */
  async listOutcomes(runId: string, opts: RequestOpts = {}): Promise<OutcomeList> {
    required("id", runId);
    return this.http.get<OutcomeList>(`/v1/evaluation/evaluations/${encodeURIComponent(runId)}/outcomes`, { signal: opts.signal });
  }

  /** Returns the score-vs-outcome correlation summary (`GET /v1/evaluation/outcomes/correlation`). */
  async outcomeCorrelation(opts: RequestOpts = {}): Promise<CorrelationSummary> {
    return this.http.get<CorrelationSummary>("/v1/evaluation/outcomes/correlation", { signal: opts.signal });
  }

  // Simulations -------------------------------------------------------------

  /** Runs a pre-deployment simulation gate (`POST /v1/evaluation/simulations`). */
  async createSimulation(input: CreateSimulationInput, opts: RequestOpts = {}): Promise<Simulation> {
    required("evaluation_run_id", input.evaluation_run_id);
    return this.http.post<Simulation>("/v1/evaluation/simulations", input, { signal: opts.signal });
  }

  /** Lists simulation gate results, most recent first (`GET /v1/evaluation/simulations`). */
  async listSimulations(params: ListParams = {}): Promise<SimulationList> {
    return this.http.get<SimulationList>("/v1/evaluation/simulations", {
      query: { limit: params.limit, offset: params.offset },
      signal: params.signal,
    });
  }

  // Observability -----------------------------------------------------------

  /** Returns the aggregate observability snapshot (`GET /v1/evaluation/observability`). */
  async observability(opts: RequestOpts = {}): Promise<Observability> {
    return this.http.get<Observability>("/v1/evaluation/observability", { signal: opts.signal });
  }

  // Usage -------------------------------------------------------------------

  /** Records one metered model call (`POST /v1/evaluation/usage`). */
  async ingestUsage(input: IngestUsageInput, opts: RequestOpts = {}): Promise<UsageRecord> {
    required("model_provider", input.model_provider);
    return this.http.post<UsageRecord>("/v1/evaluation/usage", input, { signal: opts.signal });
  }

  /** Lists usage records, most recent first (`GET /v1/evaluation/usage`). */
  async listUsage(params: ListParams = {}): Promise<UsageList> {
    return this.http.get<UsageList>("/v1/evaluation/usage", {
      query: { limit: params.limit, offset: params.offset },
      signal: params.signal,
    });
  }

  /** Returns the aggregate cost & usage summary (`GET /v1/evaluation/usage/summary`). */
  async usageSummary(opts: RequestOpts = {}): Promise<UsageSummary> {
    return this.http.get<UsageSummary>("/v1/evaluation/usage/summary", { signal: opts.signal });
  }
}
