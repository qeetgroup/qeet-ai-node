import { required } from "@/errors";
import type { HttpClient } from "@/http";
import type { JsonObject, RequestOpts } from "@/types";

// ---------------------------------------------------------------------------
// Policies (Module 36)
// ---------------------------------------------------------------------------

/** One comparison over a single evaluation-context key. */
export interface Clause {
  /** The context key being compared. Required. */
  key: string;
  /** The comparison operator: eq | in | prefix. Required. */
  op: string;
  /** Used by the eq and prefix operators. */
  value?: string;
  /** Used by the in operator. */
  values?: string[];
}

/**
 * A declarative predicate over the evaluation context. All `all` clauses must
 * hold (AND) and at least one `any` clause must hold (OR). An empty condition
 * matches every context.
 */
export interface Condition {
  all?: Clause[];
  any?: Clause[];
}

/** A stored policy-as-code rule. */
export interface PolicyRule {
  id: string;
  tenant_id?: string;
  name?: string;
  /** allow | deny */
  effect?: string;
  action_pattern?: string;
  when?: Condition;
  precedence?: number;
  framework_mapping?: string[];
  enabled?: boolean;
  created_at?: string;
}

/** The body of `governance.createPolicy`. */
export interface CreatePolicyInput {
  /** A human-readable label for the rule. Required. */
  name: string;
  /** allow or deny. Required. */
  effect: string;
  /** Gates which actions the rule applies to (exact, trailing-wildcard prefix like "model.route.*", or "*"). Defaults to "*". */
  action_pattern?: string;
  /** The declarative condition over the evaluation context. */
  when?: Condition;
  /** Breaks conflicts within an effect; higher wins. */
  precedence?: number;
  /** Ties the rule to compliance-framework controls. */
  framework_mapping?: string[];
  /** Toggles the rule; defaults to true server-side. */
  enabled?: boolean;
}

/** The response of `governance.listPolicies`. */
export interface PolicyList {
  policies: PolicyRule[];
}

/** The body of `governance.evaluatePolicy`. */
export interface EvaluateInput {
  /** The action being gated. Required. */
  action: string;
  /** Arbitrary key/value map; values may be scalars or lists. */
  context?: JsonObject;
}

/** The verdict of `governance.evaluatePolicy`. */
export interface Decision {
  /** allow | deny */
  decision: string;
  matched_policy_id?: string;
  matched_policy?: string;
  reason: string;
  frameworks?: string[];
}

// ---------------------------------------------------------------------------
// Risk scoring (Module 37)
// ---------------------------------------------------------------------------

/** One weighted component of a composite risk score. */
export interface RiskFactor {
  name: string;
  weight: number;
  /** 0..1 */
  normalized: number;
  /** weight*normalized*100 */
  points: number;
  detail: string;
}

/** The body of `governance.scoreRisk`. */
export interface RiskScoreInput {
  /** Classifies what is being scored (e.g. "agent"). Required. */
  subject_type: string;
  /** Identifies the scored subject. Required. */
  subject_id: string;
  capability_count?: number;
  /** none | low | internal | pii | regulated */
  data_sensitivity?: string;
  delegation_depth?: number;
  external_access?: boolean;
  policy_violations?: number;
  /** When false the score is provisional and floored conservatively. */
  has_history?: boolean;
}

/** A recorded, transparent 0–100 composite score. */
export interface RiskScore {
  id: string;
  tenant_id?: string;
  subject_type?: string;
  subject_id?: string;
  score: number;
  /** low | medium | high */
  band?: string;
  provisional: boolean;
  factors?: RiskFactor[];
  created_at?: string;
}

/** The response of `governance.listRiskScores`. */
export interface RiskScoreList {
  risk_scores: RiskScore[];
}

// ---------------------------------------------------------------------------
// Dashboard (Module 38)
// ---------------------------------------------------------------------------

/** The governance posture aggregate. */
export interface DashboardStats {
  policies: number;
  attestations: number;
  open_threats: number;
  /** null when no scores recorded yet */
  avg_risk_score: number | null;
  high_risk_subjects: number;
  consent_records: number;
  note: string;
}

// ---------------------------------------------------------------------------
// AIBOM (Module 39)
// ---------------------------------------------------------------------------

/** One entry in an AI Bill of Materials. */
export interface AIBOMComponent {
  /** model | mcp_server | prompt_template | dataset | tool | plugin */
  type: string;
  /** Identifies the component (e.g. "acme-crm-connector@2.4.1"). Required. */
  id: string;
  /** verified-vendor | signed | internal | unverified */
  provenance?: string;
  /** first-party | vetted-third-party | untrusted */
  trust_tier?: string;
  /** clean | vulnerable | unscanned */
  cve_status?: string;
}

/** The body of `governance.generateAIBOM`. */
export interface CreateAIBOMInput {
  /** References the agent the AIBOM is for. Required. */
  agent_ref: string;
  /** The capability manifest; at least one component is required. */
  components: AIBOMComponent[];
}

/** A generated, gated AI Bill of Materials. */
export interface AIBOMRecord {
  id: string;
  tenant_id?: string;
  agent_ref?: string;
  components?: AIBOMComponent[];
  component_count?: number;
  /** pass | review | fail */
  gate_status?: string;
  gate_reasons?: string[];
  generated_at?: string;
  created_at?: string;
}

/** The response of `governance.listAIBOM`. */
export interface AIBOMList {
  aibom_records: AIBOMRecord[];
}

// ---------------------------------------------------------------------------
// Attestations (Module 40)
// ---------------------------------------------------------------------------

/** The body of `governance.createAttestation`. */
export interface CreateAttestationInput {
  /** Names the certification track (e.g. "SOC2"). Required. */
  framework: string;
  /** not_started | in_progress | attested | expired */
  status?: string;
  evidence_url?: string;
  valid_from?: string;
  valid_until?: string;
  notes?: string;
}

/** Tracks a certification track's status. */
export interface Attestation {
  id: string;
  tenant_id?: string;
  framework?: string;
  status?: string;
  /** Derived; "expired" when an attested record is past valid_until. */
  effective_status?: string;
  evidence_url?: string | null;
  valid_from?: string | null;
  valid_until?: string | null;
  notes?: string | null;
  created_at?: string;
}

/** The response of `governance.listAttestations`. */
export interface AttestationList {
  attestations: Attestation[];
}

// ---------------------------------------------------------------------------
// Threat findings (Module 41)
// ---------------------------------------------------------------------------

/** The body of `governance.createThreat`. */
export interface CreateThreatInput {
  /** Classifies the finding (e.g. "prompt_injection"). Required. High-risk categories are auto-elevated. */
  category: string;
  /** low | medium | high | critical; auto-classified when omitted. */
  severity?: string;
  /** open | investigating | resolved | false_positive */
  status?: string;
  subject_ref?: string;
  /** Free-form structured detail about the finding. */
  detail?: JsonObject;
}

/** A recorded runtime threat. */
export interface ThreatFinding {
  id: string;
  tenant_id?: string;
  category?: string;
  severity?: string;
  status?: string;
  subject_ref?: string | null;
  detail?: JsonObject;
  /** true when the category rule raised the severity. */
  auto_elevated: boolean;
  created_at?: string;
  resolved_at?: string | null;
}

/** The response of `governance.listThreats`. */
export interface ThreatList {
  threats: ThreatFinding[];
}

// ---------------------------------------------------------------------------
// DPDP consent ledger (Module 42)
// ---------------------------------------------------------------------------

/** The body of `governance.recordConsent`. */
export interface CreateConsentInput {
  /** Identifies the data subject. Required. */
  data_subject_id: string;
  /** Names why the data is processed (e.g. "memory"). Required. */
  purpose: string;
  /** granted or withdrawn (append-only ledger). */
  consent_status?: string;
  /** Defaults to the deployment's configured region when omitted. */
  residency_region?: string;
  source_product?: string;
}

/** One append-only DPDP consent-ledger entry. */
export interface ConsentRecord {
  id: string;
  tenant_id?: string;
  data_subject_id?: string;
  purpose?: string;
  /** granted | withdrawn */
  consent_status?: string;
  residency_region?: string;
  source_product?: string | null;
  created_at?: string;
}

/** The response of `governance.listConsent`. `residency_region` is the deployment's configured region. */
export interface ConsentList {
  consent_records: ConsentRecord[];
  residency_region?: string;
}

/**
 * The Qeet AI Governance, Security & Compliance API (`/v1/governance`, Cluster
 * G): the policy-as-code engine and its real-time evaluator, transparent risk
 * scoring, the AIBOM supply-chain gate, compliance attestations, runtime threat
 * findings, and the India DPDP consent ledger.
 */
export class GovernanceService {
  constructor(private readonly http: HttpClient) {}

  // Policies ----------------------------------------------------------------

  /** Stores a policy-as-code rule (`POST /v1/governance/policies`). */
  async createPolicy(input: CreatePolicyInput, opts: RequestOpts = {}): Promise<PolicyRule> {
    required("name", input.name);
    required("effect", input.effect);
    return this.http.post<PolicyRule>("/v1/governance/policies", input, { signal: opts.signal });
  }

  /** Lists policy rules, highest precedence first (`GET /v1/governance/policies`). */
  async listPolicies(opts: RequestOpts = {}): Promise<PolicyList> {
    return this.http.get<PolicyList>("/v1/governance/policies", { signal: opts.signal });
  }

  /**
   * Resolves an action+context against the tenant's rules
   * (`POST /v1/governance/policies/evaluate`). Most-restrictive-wins; fails
   * closed (default-deny) when nothing matches.
   */
  async evaluatePolicy(input: EvaluateInput, opts: RequestOpts = {}): Promise<Decision> {
    required("action", input.action);
    return this.http.post<Decision>("/v1/governance/policies/evaluate", input, { signal: opts.signal });
  }

  // Risk --------------------------------------------------------------------

  /** Computes and stores a risk score (`POST /v1/governance/risk-score`). */
  async scoreRisk(input: RiskScoreInput, opts: RequestOpts = {}): Promise<RiskScore> {
    required("subject_type", input.subject_type);
    required("subject_id", input.subject_id);
    return this.http.post<RiskScore>("/v1/governance/risk-score", input, { signal: opts.signal });
  }

  /** Lists recorded risk scores, most recent first (`GET /v1/governance/risk-scores`). */
  async listRiskScores(opts: RequestOpts = {}): Promise<RiskScoreList> {
    return this.http.get<RiskScoreList>("/v1/governance/risk-scores", { signal: opts.signal });
  }

  // Dashboard ---------------------------------------------------------------

  /** Returns the governance posture aggregate (`GET /v1/governance/dashboard`). */
  async dashboard(opts: RequestOpts = {}): Promise<DashboardStats> {
    return this.http.get<DashboardStats>("/v1/governance/dashboard", { signal: opts.signal });
  }

  // AIBOM -------------------------------------------------------------------

  /** Generates and gates an AIBOM (`POST /v1/governance/aibom`). */
  async generateAIBOM(input: CreateAIBOMInput, opts: RequestOpts = {}): Promise<AIBOMRecord> {
    required("agent_ref", input.agent_ref);
    if (!input.components || input.components.length === 0) required("components", "");
    return this.http.post<AIBOMRecord>("/v1/governance/aibom", input, { signal: opts.signal });
  }

  /** Lists AIBOM records, most recent first (`GET /v1/governance/aibom`). */
  async listAIBOM(opts: RequestOpts = {}): Promise<AIBOMList> {
    return this.http.get<AIBOMList>("/v1/governance/aibom", { signal: opts.signal });
  }

  /** Fetches a single AIBOM record by ID (`GET /v1/governance/aibom/{id}`). */
  async getAIBOM(id: string, opts: RequestOpts = {}): Promise<AIBOMRecord> {
    required("id", id);
    return this.http.get<AIBOMRecord>(`/v1/governance/aibom/${encodeURIComponent(id)}`, { signal: opts.signal });
  }

  // Attestations ------------------------------------------------------------

  /** Records a compliance attestation (`POST /v1/governance/attestations`). */
  async createAttestation(input: CreateAttestationInput, opts: RequestOpts = {}): Promise<Attestation> {
    required("framework", input.framework);
    return this.http.post<Attestation>("/v1/governance/attestations", input, { signal: opts.signal });
  }

  /** Lists compliance attestations (`GET /v1/governance/attestations`). */
  async listAttestations(opts: RequestOpts = {}): Promise<AttestationList> {
    return this.http.get<AttestationList>("/v1/governance/attestations", { signal: opts.signal });
  }

  // Threats -----------------------------------------------------------------

  /** Records a threat finding (`POST /v1/governance/threats`). */
  async createThreat(input: CreateThreatInput, opts: RequestOpts = {}): Promise<ThreatFinding> {
    required("category", input.category);
    return this.http.post<ThreatFinding>("/v1/governance/threats", input, { signal: opts.signal });
  }

  /**
   * Lists threat findings, most recent first (`GET /v1/governance/threats`).
   * Pass a `status` to filter (open | investigating | resolved |
   * false_positive).
   */
  async listThreats(params: { status?: string } & RequestOpts = {}): Promise<ThreatList> {
    return this.http.get<ThreatList>("/v1/governance/threats", {
      query: { status: params.status },
      signal: params.signal,
    });
  }

  // DPDP consent ------------------------------------------------------------

  /** Appends a DPDP consent-ledger entry (`POST /v1/governance/dpdp/consent`). */
  async recordConsent(input: CreateConsentInput, opts: RequestOpts = {}): Promise<ConsentRecord> {
    required("data_subject_id", input.data_subject_id);
    required("purpose", input.purpose);
    return this.http.post<ConsentRecord>("/v1/governance/dpdp/consent", input, { signal: opts.signal });
  }

  /**
   * Retrieves consent records (`GET /v1/governance/dpdp/consent`). Pass
   * `data_subject_id` to filter to one data subject's history.
   */
  async listConsent(params: { data_subject_id?: string } & RequestOpts = {}): Promise<ConsentList> {
    return this.http.get<ConsentList>("/v1/governance/dpdp/consent", {
      query: { data_subject_id: params.data_subject_id },
      signal: params.signal,
    });
  }
}
