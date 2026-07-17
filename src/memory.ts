import { required } from "@/errors";
import type { HttpClient } from "@/http";
import type { JsonObject, ListParams, RequestOpts } from "@/types";

// ---------------------------------------------------------------------------
// Facts
// ---------------------------------------------------------------------------

/** A single observed statement about an entity. */
export interface Fact {
  id: string;
  entity_id?: string;
  predicate?: string;
  value?: unknown;
  confidence?: number;
  source?: string;
  observed_at?: string;
  created_at?: string;
  metadata?: JsonObject;
}

/** The body of `memory.writeFact`. */
export interface WriteFactInput {
  /** The entity the fact is about. Required. */
  entity_id: string;
  /** The attribute or relation being asserted. Required. */
  predicate: string;
  /** The asserted value (any JSON type). */
  value?: unknown;
  /** An optional 0..1 certainty score. */
  confidence?: number;
  /** Where the fact came from. */
  source?: string;
  /** Free-form data stored with the fact. */
  metadata?: JsonObject;
}

/** The response of `memory.listFacts`. */
export interface FactList {
  facts: Fact[];
  total?: number;
}

// ---------------------------------------------------------------------------
// Entities
// ---------------------------------------------------------------------------

/** A node in the knowledge graph — a person, org, resource, or concept. */
export interface Entity {
  id: string;
  type?: string;
  name?: string;
  created_at?: string;
  updated_at?: string;
  metadata?: JsonObject;
}

/** The body of `memory.createEntity`. */
export interface CreateEntityInput {
  /** Classifies the entity (e.g. "person", "org", "document"). Required. */
  type: string;
  /** A human-readable label. */
  name?: string;
  /** Free-form data stored with the entity. */
  metadata?: JsonObject;
}

/** The response of `memory.listEntities`. */
export interface EntityList {
  entities: Entity[];
  total?: number;
}

// ---------------------------------------------------------------------------
// Edges
// ---------------------------------------------------------------------------

/** A directed, time-bounded relationship between two entities. */
export interface Edge {
  id: string;
  from_id?: string;
  to_id?: string;
  relation?: string;
  valid_from?: string;
  valid_to?: string;
  metadata?: JsonObject;
}

/** The response of `memory.listEdges`. */
export interface EdgeList {
  edges: Edge[];
  total?: number;
}

/** The query parameters of `memory.listEdges`. */
export interface ListEdgesParams extends RequestOpts {
  /** Scopes edges to those touching this entity. Required. */
  entity_id: string;
  /**
   * An optional RFC 3339 timestamp for a point-in-time (temporal) view of the
   * graph — only edges valid at that instant are returned.
   */
  as_of?: string;
}

// ---------------------------------------------------------------------------
// Summaries
// ---------------------------------------------------------------------------

/** A rolled-up, natural-language digest of memory for an entity or scope. */
export interface Summary {
  id: string;
  entity_id?: string;
  scope?: string;
  content?: string;
  created_at?: string;
  metadata?: JsonObject;
}

/** The body of `memory.writeSummary`. */
export interface WriteSummaryInput {
  /** The summary text. Required. */
  content: string;
  /** Optionally attaches the summary to an entity. */
  entity_id?: string;
  /** Optionally names the summary's scope (e.g. "session", "profile"). */
  scope?: string;
  /** Free-form data stored with the summary. */
  metadata?: JsonObject;
}

/** The response of `memory.listSummaries`. */
export interface SummaryList {
  summaries: Summary[];
  total?: number;
}

/**
 * The Qeet AI Memory API (`/v1/memory`): the facts an agent knows, the entities
 * those facts are about, the temporal edges between entities, and the rolled-up
 * summaries.
 */
export class MemoryService {
  constructor(private readonly http: HttpClient) {}

  // Facts -------------------------------------------------------------------

  /** Records a fact (`POST /v1/memory/facts`). */
  async writeFact(input: WriteFactInput, opts: RequestOpts = {}): Promise<Fact> {
    required("entity_id", input.entity_id);
    required("predicate", input.predicate);
    return this.http.post<Fact>("/v1/memory/facts", input, { signal: opts.signal });
  }

  /** Lists the facts recorded for an entity (`GET /v1/memory/facts?entity_id=`). */
  async listFacts(entityId: string, params: ListParams = {}): Promise<FactList> {
    required("entity_id", entityId);
    return this.http.get<FactList>("/v1/memory/facts", {
      query: { entity_id: entityId, limit: params.limit, offset: params.offset },
      signal: params.signal,
    });
  }

  // Entities ----------------------------------------------------------------

  /** Creates an entity (`POST /v1/memory/entities`). */
  async createEntity(input: CreateEntityInput, opts: RequestOpts = {}): Promise<Entity> {
    required("type", input.type);
    return this.http.post<Entity>("/v1/memory/entities", input, { signal: opts.signal });
  }

  /** Lists entities (`GET /v1/memory/entities`). */
  async listEntities(params: ListParams = {}): Promise<EntityList> {
    return this.http.get<EntityList>("/v1/memory/entities", {
      query: { limit: params.limit, offset: params.offset },
      signal: params.signal,
    });
  }

  /** Fetches a single entity by ID (`GET /v1/memory/entities/{id}`). */
  async getEntity(id: string, opts: RequestOpts = {}): Promise<Entity> {
    required("id", id);
    return this.http.get<Entity>(`/v1/memory/entities/${encodeURIComponent(id)}`, { signal: opts.signal });
  }

  // Edges -------------------------------------------------------------------

  /**
   * Lists the edges touching an entity, optionally as of a point in time
   * (`GET /v1/memory/edges?entity_id=&as_of=`).
   */
  async listEdges(params: ListEdgesParams): Promise<EdgeList> {
    required("entity_id", params.entity_id);
    return this.http.get<EdgeList>("/v1/memory/edges", {
      query: { entity_id: params.entity_id, as_of: params.as_of },
      signal: params.signal,
    });
  }

  // Summaries ---------------------------------------------------------------

  /** Records a summary (`POST /v1/memory/summaries`). */
  async writeSummary(input: WriteSummaryInput, opts: RequestOpts = {}): Promise<Summary> {
    required("content", input.content);
    return this.http.post<Summary>("/v1/memory/summaries", input, { signal: opts.signal });
  }

  /** Lists summaries (`GET /v1/memory/summaries`). */
  async listSummaries(params: ListParams = {}): Promise<SummaryList> {
    return this.http.get<SummaryList>("/v1/memory/summaries", {
      query: { limit: params.limit, offset: params.offset },
      signal: params.signal,
    });
  }
}
