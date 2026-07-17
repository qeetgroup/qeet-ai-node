import { required } from "@/errors";
import type { HttpClient } from "@/http";
import type { JsonObject, RequestOpts } from "@/types";

// ---------------------------------------------------------------------------
// Knowledge (Cluster C)
// ---------------------------------------------------------------------------

/** The body of `ai.knowledge.retrieve`. */
export interface RetrieveInput {
  /** The retrieval query. Required. */
  query: string;
  /** Caps the number of ranked results (1..50; default 5 server-side). */
  k?: number;
  /** Graph-expansion depth (0..4; default 1 server-side). */
  hops?: number;
}

/** The Knowledge & Context cluster (`/v1/knowledge` on the AI service). */
export class AIKnowledgeService {
  constructor(private readonly http: HttpClient) {}

  /** Runs deterministic ranked retrieval (`POST /v1/knowledge/retrieve`). */
  async retrieve(input: RetrieveInput, opts: RequestOpts = {}): Promise<JsonObject> {
    required("query", input.query);
    return this.http.post<JsonObject>("/v1/knowledge/retrieve", input, { signal: opts.signal });
  }

  /**
   * Returns the company/product architecture (knowledge) graph
   * (`GET /v1/knowledge/architecture`) — nodes are products, edges are platform
   * dependencies.
   */
  async graph(opts: RequestOpts = {}): Promise<JsonObject> {
    return this.http.get<JsonObject>("/v1/knowledge/architecture", { signal: opts.signal });
  }
}

// ---------------------------------------------------------------------------
// Reasoning (Cluster D)
// ---------------------------------------------------------------------------

/** The Reasoning & Planning cluster (`/v1/reasoning` on the AI service). */
export class AIReasoningService {
  constructor(private readonly http: HttpClient) {}

  /** Resolves a natural-language request into a grounded intent (`POST /v1/reasoning/intent`). */
  async intent(text: string, opts: RequestOpts = {}): Promise<JsonObject> {
    required("text", text);
    return this.http.post<JsonObject>("/v1/reasoning/intent", { text }, { signal: opts.signal });
  }
}

// ---------------------------------------------------------------------------
// Runtime (Cluster E)
// ---------------------------------------------------------------------------

/** The body of `ai.runtime.registerAgent`. */
export interface RegisterRuntimeAgentInput {
  /** Labels the runtime agent. Required. */
  name: string;
  /** The agent version (default "1.0.0" server-side). */
  version?: string;
  /** Declares the agent's capabilities/permissions. */
  manifest?: JsonObject;
}

/** The Agent Runtime cluster (`/v1/runtime` on the AI service). */
export class AIRuntimeService {
  constructor(private readonly http: HttpClient) {}

  /** Registers a runtime agent (`POST /v1/runtime/agents`). */
  async registerAgent(input: RegisterRuntimeAgentInput, opts: RequestOpts = {}): Promise<JsonObject> {
    required("name", input.name);
    return this.http.post<JsonObject>("/v1/runtime/agents", input, { signal: opts.signal });
  }

  /** Lists runtime agents (`GET /v1/runtime/agents`). */
  async listAgents(opts: RequestOpts = {}): Promise<JsonObject> {
    return this.http.get<JsonObject>("/v1/runtime/agents", { signal: opts.signal });
  }
}

// ---------------------------------------------------------------------------
// Cross-Product Contextual Intelligence (the crown jewel)
// ---------------------------------------------------------------------------

/** One graph neighbour of the subject entity in an `IntelligenceContext`. */
export interface RelatedEntity {
  node_id: string;
  name?: string;
  entity_type?: string;
  relationship?: string;
  weight?: number;
}

/**
 * The unified, ranked cross-product context for an entity, assembled from the
 * Universal Memory Engine and the knowledge graph. It degrades gracefully: when
 * the memory core is unreachable `degraded` is true and the view is served from
 * whatever was previously ingested locally.
 */
export interface IntelligenceContext {
  entity_id: string;
  node_id?: string;
  entity_type?: string;
  degraded: boolean;
  degraded_reason?: string;
  source_products?: string[];
  fact_count?: number;
  facts_by_product?: Record<string, JsonObject[]>;
  ranked_context?: JsonObject[];
  related_entities?: RelatedEntity[];
}

/** The Cross-Product Contextual Intelligence feature (`/v1/intelligence`). */
export class AIIntelligenceService {
  constructor(private readonly http: HttpClient) {}

  /**
   * Returns the unified, ranked cross-product context for an entity
   * (`GET /v1/intelligence/context?entity_id=`).
   */
  async context(entityId: string, opts: RequestOpts = {}): Promise<IntelligenceContext> {
    required("entity_id", entityId);
    return this.http.get<IntelligenceContext>("/v1/intelligence/context", {
      query: { entity_id: entityId },
      signal: opts.signal,
    });
  }
}

/**
 * Reaches the Python AI service (:4402) — the AI-heavy clusters that
 * intentionally do not live in the Go core. Groups Knowledge (Cluster C),
 * Reasoning (Cluster D), Runtime (Cluster E), and the crown-jewel Cross-Product
 * Contextual Intelligence feature. Its base URL defaults to
 * `http://localhost:4402` and is set with the `aiBaseUrl` config field; it
 * shares the client's Bearer key, headers, and fetch. AI-cluster responses are
 * intentionally schema-flexible, so most are returned as `JsonObject`; the
 * Intelligence context is typed.
 */
export class AIService {
  /** Ranked retrieval and the knowledge/architecture graph. */
  readonly knowledge: AIKnowledgeService;
  /** Grounded intent resolution. */
  readonly reasoning: AIReasoningService;
  /** Agent registration and listing. */
  readonly runtime: AIRuntimeService;
  /** The crown-jewel cross-product context view. */
  readonly intelligence: AIIntelligenceService;

  constructor(http: HttpClient) {
    this.knowledge = new AIKnowledgeService(http);
    this.reasoning = new AIReasoningService(http);
    this.runtime = new AIRuntimeService(http);
    this.intelligence = new AIIntelligenceService(http);
  }
}
