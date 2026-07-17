/**
 * The official server-side Node.js/TypeScript SDK for Qeet AI — the identity,
 * memory, knowledge, and agent-infrastructure layer for autonomous agents. It
 * covers the Go core (`:4401`) — agent Identity, agent Memory, Governance,
 * Evaluation, Workflow, and the Developer Platform & Marketplace — plus the
 * Python AI service (`:4402`, `client.ai`): Knowledge, Reasoning, Runtime, and
 * the crown-jewel Cross-Product Contextual Intelligence.
 *
 * Authenticate with a secret API key; it is sent as `Authorization: Bearer
 * <apiKey>` and must never ship to a browser or other client-side code. The
 * package has zero third-party runtime dependencies — only the Node.js runtime
 * (`fetch`).
 *
 *   import { QeetAIClient } from "@qeet-ai/node";
 *
 *   const client = new QeetAIClient({ apiKey: process.env.QEETAI_API_KEY! });
 *   const agent = await client.identity.createAgent({ name: "billing-copilot" });
 *   const ctx = await client.ai.intelligence.context(entityId);
 *
 * Request/response field shapes track the OpenAPI specs in
 * `qeet-ai/api/openapi/` (and the AI service's routes); where a schema is still
 * being finalized, free-form fields are typed as the permissive `JsonObject` so
 * new keys don't require an SDK release.
 */
export { QeetAIClient } from "@/client";

export { SDK_VERSION as VERSION } from "@/version";

export { QeetAIError, NetworkError, ValidationError } from "@/errors";

export type { QeetAIConfig, RequestOpts, ListParams, JsonObject, Module, ModuleList } from "@/types";

export type {
  Agent,
  CreateAgentInput,
  AgentList,
  Delegation,
  CreateDelegationInput,
  DelegationList,
  Token,
  IssueTokenInput,
  IntrospectTokenInput,
  TokenIntrospection,
  Machine,
  RegisterMachineInput,
  MachineList,
  Revocation,
  RevocationList,
} from "@/identity";
export { IdentityService } from "@/identity";

export type {
  Fact,
  WriteFactInput,
  FactList,
  Entity,
  CreateEntityInput,
  EntityList,
  Edge,
  EdgeList,
  ListEdgesParams,
  Summary,
  WriteSummaryInput,
  SummaryList,
} from "@/memory";
export { MemoryService } from "@/memory";

export type {
  Clause,
  Condition,
  PolicyRule,
  CreatePolicyInput,
  PolicyList,
  EvaluateInput,
  Decision,
  RiskFactor,
  RiskScoreInput,
  RiskScore,
  RiskScoreList,
  DashboardStats,
  AIBOMComponent,
  CreateAIBOMInput,
  AIBOMRecord,
  AIBOMList,
  CreateAttestationInput,
  Attestation,
  AttestationList,
  CreateThreatInput,
  ThreatFinding,
  ThreatList,
  CreateConsentInput,
  ConsentRecord,
  ConsentList,
} from "@/governance";
export { GovernanceService } from "@/governance";

export type {
  CaseInput,
  CreateRunInput,
  EvaluationRun,
  Case,
  RunWithCases,
  EvaluationRunList,
  LinkOutcomeInput,
  Outcome,
  OutcomeList,
  CorrelationSummary,
  CreateSimulationInput,
  Simulation,
  SimulationList,
  Observability,
  IngestUsageInput,
  UsageRecord,
  UsageList,
  ProviderUsage,
  AgentUsage,
  UsageSummary,
} from "@/evaluation";
export { EvaluationService } from "@/evaluation";

export type {
  Step,
  Workflow,
  CreateWorkflowInput,
  WorkflowList,
  WorkflowStepRun,
  WorkflowRun,
  WorkflowRunList,
  Trigger,
  CreateTriggerInput,
  TriggerList,
  Approval,
  DecisionInput,
  DecisionResponse,
  NotificationRoute,
  CreateNotifyRouteInput,
  NotifyRouteList,
} from "@/workflow";
export { WorkflowService } from "@/workflow";

export type {
  DeveloperKey,
  IssueKeyInput,
  IssueKeyResult,
  DeveloperKeyList,
  Plugin,
  RegisterPluginInput,
  PluginList,
  MarketplaceListing,
  CreateListingInput,
  MarketplaceListingList,
  ListingFilter,
  VettingReview,
  RecordVettingInput,
  VettingResult,
  VettingReviewList,
  UsageMeter,
  RecordUsageInput,
  UsageMeterList,
  HandoffLine,
  BillingHandoffResponse,
  DeveloperApp,
  RegisterAppInput,
  DeveloperAppList,
} from "@/devplatform";
export { DevPlatformService } from "@/devplatform";

export type {
  RetrieveInput,
  RegisterRuntimeAgentInput,
  RelatedEntity,
  IntelligenceContext,
} from "@/ai";
export {
  AIService,
  AIKnowledgeService,
  AIReasoningService,
  AIRuntimeService,
  AIIntelligenceService,
} from "@/ai";
