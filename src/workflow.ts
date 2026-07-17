import { required, ValidationError } from "@/errors";
import type { HttpClient } from "@/http";
import type { JsonObject, ListParams, RequestOpts } from "@/types";

// ---------------------------------------------------------------------------
// Workflow definitions (Module 31)
// ---------------------------------------------------------------------------

/** One node in a workflow's directed step list. */
export interface Step {
  /** The step's unique id within the workflow. Required. */
  id: string;
  /** noop | log | publish_event | approval | notify. Required. */
  type: string;
  /** Per-type parameters (e.g. log→{message}). */
  config?: JsonObject;
  /** The following node id (visual graph representation). */
  next?: string;
}

/** A stored workflow definition. */
export interface Workflow {
  id: string;
  tenant_id?: string;
  name?: string;
  version?: number;
  steps?: Step[];
  /** draft | active | archived */
  status?: string;
  created_at?: string;
  updated_at?: string;
}

/** The body of `workflow.createWorkflow` and `workflow.updateWorkflow`. */
export interface CreateWorkflowInput {
  /** Labels the workflow. Required. */
  name: string;
  /** The workflow's step graph; at least one step is required. */
  steps: Step[];
}

/** The response of `workflow.listWorkflows`. */
export interface WorkflowList {
  workflows: Workflow[];
}

// ---------------------------------------------------------------------------
// Runs (Module 31)
// ---------------------------------------------------------------------------

/** One recorded step execution within a run. */
export interface WorkflowStepRun {
  id: string;
  run_id?: string;
  step_id?: string;
  step_type?: string;
  seq: number;
  /** pending | running | succeeded | failed | skipped */
  status?: string;
  output?: JsonObject;
  error?: string;
  started_at?: string;
  finished_at?: string;
}

/** A workflow execution with its ordered step runs. */
export interface WorkflowRun {
  id: string;
  tenant_id?: string;
  workflow_definition_id?: string;
  /** pending | running | succeeded | failed | awaiting_approval | aborted */
  status?: string;
  trigger_source?: string;
  error?: string;
  started_at?: string;
  finished_at?: string;
  created_at?: string;
  steps?: WorkflowStepRun[];
}

/** The response of `workflow.listRuns`. */
export interface WorkflowRunList {
  runs: WorkflowRun[];
}

// ---------------------------------------------------------------------------
// Triggers (Module 33)
// ---------------------------------------------------------------------------

/** Subscribes a workflow to an event-bus subject. */
export interface Trigger {
  id: string;
  tenant_id?: string;
  workflow_definition_id?: string;
  subject?: string;
  enabled: boolean;
  created_at?: string;
}

/** The body of `workflow.createTrigger`. */
export interface CreateTriggerInput {
  /** The workflow to run when the subject fires. Required. */
  workflow_definition_id: string;
  /** The bus subject to subscribe to (e.g. "memory.fact.written"). Required. */
  subject: string;
  /** Toggles the trigger; defaults to true server-side. */
  enabled?: boolean;
}

/** The response of `workflow.listTriggers`. */
export interface TriggerList {
  triggers: Trigger[];
}

// ---------------------------------------------------------------------------
// Approval gates (Module 34)
// ---------------------------------------------------------------------------

/** A human-in-the-loop gate on a paused run. */
export interface Approval {
  id: string;
  tenant_id?: string;
  run_id?: string;
  step_id?: string;
  /** pending | approved | rejected */
  status?: string;
  context?: JsonObject;
  decided_by?: string;
  decided_at?: string;
  created_at?: string;
}

/** The optional body of `workflow.approveGate` / `workflow.rejectGate`. */
export interface DecisionInput {
  /** Records who made the decision. */
  decided_by?: string;
  /** Recorded on the step when rejecting. */
  reason?: string;
}

/** Pairs the decided gate with its (resumed or aborted) run. */
export interface DecisionResponse {
  approval: Approval;
  run: WorkflowRun;
}

// ---------------------------------------------------------------------------
// Notify routes (Module 35)
// ---------------------------------------------------------------------------

/** A recorded Qeet Notify routing intent. */
export interface NotificationRoute {
  id: string;
  tenant_id?: string;
  run_id?: string;
  step_id?: string;
  channel_hint?: string;
  urgency?: string;
  recipient?: string;
  payload?: JsonObject;
  /** requested | handed_off | failed */
  status?: string;
  created_at?: string;
}

/** The body of `workflow.createNotifyRoute`. At least one of `recipient` or `channel_hint` is required. */
export interface CreateNotifyRouteInput {
  run_id?: string;
  step_id?: string;
  channel_hint?: string;
  urgency?: string;
  recipient?: string;
  /** Structured data only — never a pre-rendered message. */
  payload?: JsonObject;
}

/** The response of `workflow.listNotifyRoutes`. */
export interface NotifyRouteList {
  notify_routes: NotificationRoute[];
}

/**
 * The Qeet AI Workflow & Automation API (`/v1/workflow`, Cluster F): the
 * dual-mode workflow builder, the sequential executor and its per-step run
 * history, cross-product automation triggers, human-in-the-loop approval gates,
 * and Qeet Notify routing intents.
 */
export class WorkflowService {
  constructor(private readonly http: HttpClient) {}

  // Definitions -------------------------------------------------------------

  /** Stores a workflow definition (`POST /v1/workflow/workflows`). */
  async createWorkflow(input: CreateWorkflowInput, opts: RequestOpts = {}): Promise<Workflow> {
    required("name", input.name);
    if (!input.steps || input.steps.length === 0) required("steps", "");
    return this.http.post<Workflow>("/v1/workflow/workflows", input, { signal: opts.signal });
  }

  /** Lists workflow definitions (`GET /v1/workflow/workflows`). */
  async listWorkflows(params: ListParams = {}): Promise<WorkflowList> {
    return this.http.get<WorkflowList>("/v1/workflow/workflows", {
      query: { limit: params.limit, offset: params.offset },
      signal: params.signal,
    });
  }

  /** Fetches a workflow definition (`GET /v1/workflow/workflows/{id}`). */
  async getWorkflow(id: string, opts: RequestOpts = {}): Promise<Workflow> {
    required("id", id);
    return this.http.get<Workflow>(`/v1/workflow/workflows/${encodeURIComponent(id)}`, { signal: opts.signal });
  }

  /** Replaces a definition and bumps its version (`PUT /v1/workflow/workflows/{id}`). */
  async updateWorkflow(id: string, input: CreateWorkflowInput, opts: RequestOpts = {}): Promise<Workflow> {
    required("id", id);
    required("name", input.name);
    if (!input.steps || input.steps.length === 0) required("steps", "");
    return this.http.request<Workflow>("PUT", `/v1/workflow/workflows/${encodeURIComponent(id)}`, {
      body: input,
      signal: opts.signal,
    });
  }

  // Runs --------------------------------------------------------------------

  /** Executes a workflow (`POST /v1/workflow/workflows/{id}/run`). */
  async runWorkflow(id: string, opts: RequestOpts = {}): Promise<WorkflowRun> {
    required("id", id);
    return this.http.post<WorkflowRun>(`/v1/workflow/workflows/${encodeURIComponent(id)}/run`, undefined, { signal: opts.signal });
  }

  /** Lists workflow runs, newest first (`GET /v1/workflow/runs`). */
  async listRuns(params: ListParams = {}): Promise<WorkflowRunList> {
    return this.http.get<WorkflowRunList>("/v1/workflow/runs", {
      query: { limit: params.limit, offset: params.offset },
      signal: params.signal,
    });
  }

  /** Fetches a run with its step-run history (`GET /v1/workflow/runs/{id}`). */
  async getRun(id: string, opts: RequestOpts = {}): Promise<WorkflowRun> {
    required("id", id);
    return this.http.get<WorkflowRun>(`/v1/workflow/runs/${encodeURIComponent(id)}`, { signal: opts.signal });
  }

  // Triggers ----------------------------------------------------------------

  /** Subscribes a workflow to a bus subject (`POST /v1/workflow/triggers`). */
  async createTrigger(input: CreateTriggerInput, opts: RequestOpts = {}): Promise<Trigger> {
    required("workflow_definition_id", input.workflow_definition_id);
    required("subject", input.subject);
    return this.http.post<Trigger>("/v1/workflow/triggers", input, { signal: opts.signal });
  }

  /** Lists automation triggers (`GET /v1/workflow/triggers`). */
  async listTriggers(params: ListParams = {}): Promise<TriggerList> {
    return this.http.get<TriggerList>("/v1/workflow/triggers", {
      query: { limit: params.limit, offset: params.offset },
      signal: params.signal,
    });
  }

  // Approvals ---------------------------------------------------------------

  /** Approves a gate and resumes its run (`POST /v1/workflow/approvals/{id}/approve`). */
  async approveGate(id: string, input: DecisionInput = {}, opts: RequestOpts = {}): Promise<DecisionResponse> {
    required("id", id);
    return this.http.post<DecisionResponse>(`/v1/workflow/approvals/${encodeURIComponent(id)}/approve`, input, { signal: opts.signal });
  }

  /** Rejects a gate and aborts its run (`POST /v1/workflow/approvals/{id}/reject`). */
  async rejectGate(id: string, input: DecisionInput = {}, opts: RequestOpts = {}): Promise<DecisionResponse> {
    required("id", id);
    return this.http.post<DecisionResponse>(`/v1/workflow/approvals/${encodeURIComponent(id)}/reject`, input, { signal: opts.signal });
  }

  // Notify routes -----------------------------------------------------------

  /** Records a routing intent and hands it off to Qeet Notify (`POST /v1/workflow/notify-routes`). */
  async createNotifyRoute(input: CreateNotifyRouteInput, opts: RequestOpts = {}): Promise<NotificationRoute> {
    if (!input.recipient && !input.channel_hint) {
      throw new ValidationError("recipient or channel_hint", "recipient or channel_hint is required");
    }
    return this.http.post<NotificationRoute>("/v1/workflow/notify-routes", input, { signal: opts.signal });
  }

  /** Lists recorded routing intents (`GET /v1/workflow/notify-routes`). */
  async listNotifyRoutes(params: ListParams = {}): Promise<NotifyRouteList> {
    return this.http.get<NotifyRouteList>("/v1/workflow/notify-routes", {
      query: { limit: params.limit, offset: params.offset },
      signal: params.signal,
    });
  }
}
