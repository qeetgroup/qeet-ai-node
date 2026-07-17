import { required } from "@/errors";
import type { HttpClient } from "@/http";
import type { JsonObject, ListParams, RequestOpts } from "@/types";

// ---------------------------------------------------------------------------
// Agents
// ---------------------------------------------------------------------------

/** An autonomous actor with its own identity in Qeet AI. */
export interface Agent {
  id: string;
  name?: string;
  /** active | suspended | retired */
  status?: string;
  owner_id?: string;
  machine_id?: string;
  created_at?: string;
  updated_at?: string;
  metadata?: JsonObject;
}

/** The body of `identity.createAgent`. */
export interface CreateAgentInput {
  /** A human-readable label for the agent. Required. */
  name: string;
  /** Optionally ties the agent to a Qeet ID principal. */
  owner_id?: string;
  /** Optionally binds the agent to a registered machine. */
  machine_id?: string;
  /** Free-form data stored with the agent. */
  metadata?: JsonObject;
}

/** The response of `identity.listAgents`. */
export interface AgentList {
  agents: Agent[];
  total?: number;
}

// ---------------------------------------------------------------------------
// Delegations
// ---------------------------------------------------------------------------

/** A scoped grant letting one agent act on behalf of another. */
export interface Delegation {
  id: string;
  /** active | revoked | expired */
  status?: string;
  from_agent_id?: string;
  to_agent_id?: string;
  scopes?: string[];
  expires_at?: string;
  created_at?: string;
  metadata?: JsonObject;
}

/** The body of `identity.createDelegation`. */
export interface CreateDelegationInput {
  /** The delegating agent. Required. */
  from_agent_id: string;
  /** The agent receiving the grant. Required. */
  to_agent_id: string;
  /** The permissions granted. */
  scopes?: string[];
  /** An optional RFC 3339 expiry timestamp. */
  expires_at?: string;
  /** Free-form data stored with the delegation. */
  metadata?: JsonObject;
}

/** The response of `identity.listDelegations`. */
export interface DelegationList {
  delegations: Delegation[];
  total?: number;
}

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------

/** A short-lived credential an agent presents to act. */
export interface Token {
  id: string;
  access_token?: string;
  token_type?: string;
  agent_id?: string;
  scopes?: string[];
  expires_at?: string;
  issued_at?: string;
}

/** The body of `identity.issueToken`. */
export interface IssueTokenInput {
  /** The agent the token is minted for. Required. */
  agent_id: string;
  /** Optionally scopes the token to a delegation grant. */
  delegation_id?: string;
  /** Narrows the token's permissions. */
  scopes?: string[];
  /** The requested lifetime in seconds; the server may cap it. */
  ttl_seconds?: number;
}

/** The body of `identity.introspectToken`. */
export interface IntrospectTokenInput {
  /** The raw token string to introspect. Required. */
  token: string;
}

/** The result of `identity.introspectToken` (RFC 7662-style). */
export interface TokenIntrospection {
  active: boolean;
  agent_id?: string;
  token_id?: string;
  scopes?: string[];
  expires_at?: string;
  issued_at?: string;
  metadata?: JsonObject;
}

// ---------------------------------------------------------------------------
// Machines
// ---------------------------------------------------------------------------

/** A host or runtime environment an agent runs on. */
export interface Machine {
  id: string;
  name?: string;
  /** active | decommissioned */
  status?: string;
  platform?: string;
  created_at?: string;
  metadata?: JsonObject;
}

/** The body of `identity.registerMachine`. */
export interface RegisterMachineInput {
  /** A human-readable label for the machine. Required. */
  name: string;
  /** Describes the host (e.g. "linux/amd64", "k8s"). */
  platform?: string;
  /** Free-form data stored with the machine. */
  metadata?: JsonObject;
}

/** The response of `identity.listMachines`. */
export interface MachineList {
  machines: Machine[];
  total?: number;
}

// ---------------------------------------------------------------------------
// Revocations
// ---------------------------------------------------------------------------

/** One entry in the identity revocation ledger. */
export interface Revocation {
  id: string;
  subject_id?: string;
  /** token | delegation | agent | machine */
  type?: string;
  reason?: string;
  revoked_at?: string;
}

/** The response of `identity.listRevocations`. */
export interface RevocationList {
  revocations: Revocation[];
  total?: number;
}

/**
 * The Qeet AI Identity API (`/v1/identity`): the lifecycle of agents, the
 * delegations between them, the short-lived tokens they act with, the machines
 * they run on, and the revocation ledger.
 */
export class IdentityService {
  constructor(private readonly http: HttpClient) {}

  // Agents ------------------------------------------------------------------

  /** Registers a new agent (`POST /v1/identity/agents`). */
  async createAgent(input: CreateAgentInput, opts: RequestOpts = {}): Promise<Agent> {
    required("name", input.name);
    return this.http.post<Agent>("/v1/identity/agents", input, { signal: opts.signal });
  }

  /** Lists agents (`GET /v1/identity/agents`). */
  async listAgents(params: ListParams = {}): Promise<AgentList> {
    return this.http.get<AgentList>("/v1/identity/agents", {
      query: { limit: params.limit, offset: params.offset },
      signal: params.signal,
    });
  }

  /** Fetches a single agent by ID (`GET /v1/identity/agents/{id}`). */
  async getAgent(id: string, opts: RequestOpts = {}): Promise<Agent> {
    required("id", id);
    return this.http.get<Agent>(`/v1/identity/agents/${encodeURIComponent(id)}`, { signal: opts.signal });
  }

  /** Temporarily disables an agent (`POST /v1/identity/agents/{id}/suspend`). */
  async suspendAgent(id: string, opts: RequestOpts = {}): Promise<Agent> {
    required("id", id);
    return this.http.post<Agent>(`/v1/identity/agents/${encodeURIComponent(id)}/suspend`, undefined, { signal: opts.signal });
  }

  /** Permanently decommissions an agent (`POST /v1/identity/agents/{id}/retire`). Terminal. */
  async retireAgent(id: string, opts: RequestOpts = {}): Promise<Agent> {
    required("id", id);
    return this.http.post<Agent>(`/v1/identity/agents/${encodeURIComponent(id)}/retire`, undefined, { signal: opts.signal });
  }

  // Delegations -------------------------------------------------------------

  /** Creates a delegation (`POST /v1/identity/delegations`). */
  async createDelegation(input: CreateDelegationInput, opts: RequestOpts = {}): Promise<Delegation> {
    required("from_agent_id", input.from_agent_id);
    required("to_agent_id", input.to_agent_id);
    return this.http.post<Delegation>("/v1/identity/delegations", input, { signal: opts.signal });
  }

  /** Lists delegations (`GET /v1/identity/delegations`). */
  async listDelegations(params: ListParams = {}): Promise<DelegationList> {
    return this.http.get<DelegationList>("/v1/identity/delegations", {
      query: { limit: params.limit, offset: params.offset },
      signal: params.signal,
    });
  }

  /** Revokes a delegation (`POST /v1/identity/delegations/{id}/revoke`). */
  async revokeDelegation(id: string, opts: RequestOpts = {}): Promise<Delegation> {
    required("id", id);
    return this.http.post<Delegation>(`/v1/identity/delegations/${encodeURIComponent(id)}/revoke`, undefined, { signal: opts.signal });
  }

  // Tokens ------------------------------------------------------------------

  /** Mints a token (`POST /v1/identity/tokens`). */
  async issueToken(input: IssueTokenInput, opts: RequestOpts = {}): Promise<Token> {
    required("agent_id", input.agent_id);
    return this.http.post<Token>("/v1/identity/tokens", input, { signal: opts.signal });
  }

  /** Checks whether a token is active and returns its claims (`POST /v1/identity/tokens/introspect`). */
  async introspectToken(input: IntrospectTokenInput, opts: RequestOpts = {}): Promise<TokenIntrospection> {
    required("token", input.token);
    return this.http.post<TokenIntrospection>("/v1/identity/tokens/introspect", input, { signal: opts.signal });
  }

  /** Revokes a token by ID (`POST /v1/identity/tokens/{id}/revoke`). */
  async revokeToken(id: string, opts: RequestOpts = {}): Promise<void> {
    required("id", id);
    return this.http.post<void>(`/v1/identity/tokens/${encodeURIComponent(id)}/revoke`, undefined, { signal: opts.signal });
  }

  // Machines ----------------------------------------------------------------

  /** Registers a machine (`POST /v1/identity/machines`). */
  async registerMachine(input: RegisterMachineInput, opts: RequestOpts = {}): Promise<Machine> {
    required("name", input.name);
    return this.http.post<Machine>("/v1/identity/machines", input, { signal: opts.signal });
  }

  /** Lists machines (`GET /v1/identity/machines`). */
  async listMachines(params: ListParams = {}): Promise<MachineList> {
    return this.http.get<MachineList>("/v1/identity/machines", {
      query: { limit: params.limit, offset: params.offset },
      signal: params.signal,
    });
  }

  /** Retires a machine (`POST /v1/identity/machines/{id}/decommission`). */
  async decommissionMachine(id: string, opts: RequestOpts = {}): Promise<Machine> {
    required("id", id);
    return this.http.post<Machine>(`/v1/identity/machines/${encodeURIComponent(id)}/decommission`, undefined, { signal: opts.signal });
  }

  // Revocations -------------------------------------------------------------

  /** Returns the revocation ledger (`GET /v1/identity/revocations`). */
  async listRevocations(params: ListParams = {}): Promise<RevocationList> {
    return this.http.get<RevocationList>("/v1/identity/revocations", {
      query: { limit: params.limit, offset: params.offset },
      signal: params.signal,
    });
  }
}
