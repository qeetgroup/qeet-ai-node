import { required } from "@/errors";
import type { HttpClient } from "@/http";
import type { JsonObject, RequestOpts } from "@/types";

// ---------------------------------------------------------------------------
// Developer keys (Modules 47/48)
// ---------------------------------------------------------------------------

/** A self-service developer API key. The raw key is never in this projection. */
export interface DeveloperKey {
  id: string;
  tenant_id?: string;
  name?: string;
  /** First 12 chars, for display only. */
  key_prefix?: string;
  scopes?: string[];
  created_by?: string | null;
  created_at?: string;
  last_used_at?: string | null;
  revoked_at?: string | null;
}

/** The body of `devPlatform.issueKey`. */
export interface IssueKeyInput {
  /** Labels the key. Required. */
  name: string;
  scopes?: string[];
  created_by?: string | null;
}

/** The response of `devPlatform.issueKey`. `key` is the raw key, returned once. */
export interface IssueKeyResult extends DeveloperKey {
  /** The raw developer key — returned exactly once, never stored. */
  key?: string;
}

/** The response of `devPlatform.listKeys`. */
export interface DeveloperKeyList {
  keys: DeveloperKey[];
}

// ---------------------------------------------------------------------------
// Plugins (Module 49)
// ---------------------------------------------------------------------------

/** A registered MCP-native extension. */
export interface Plugin {
  id: string;
  tenant_id?: string;
  name?: string;
  mcp_endpoint?: string;
  capabilities?: string[];
  manifest?: JsonObject;
  /** registered | disabled */
  lifecycle_state?: string;
  created_at?: string;
}

/** The body of `devPlatform.registerPlugin`. */
export interface RegisterPluginInput {
  /** Labels the plugin. Required. */
  name: string;
  /** The MCP server URL — mandatory (extensions are MCP-native). Required. */
  mcp_endpoint: string;
  capabilities?: string[];
  /** Declared permissions & data-access scope. Defaults to {}. */
  manifest?: JsonObject;
}

/** The response of `devPlatform.listPlugins`. */
export interface PluginList {
  plugins: Plugin[];
}

// ---------------------------------------------------------------------------
// Marketplace (Module 50) + vetting (Module 50.1)
// ---------------------------------------------------------------------------

/** A marketplace submission. Only `approved` is publicly visible. */
export interface MarketplaceListing {
  id: string;
  tenant_id?: string;
  plugin_id?: string | null;
  name?: string;
  namespace?: string;
  summary?: string;
  /** agent | plugin | mcp_server */
  listing_type?: string;
  /** submitted | under_review | approved | rejected | revoked */
  state?: string;
  submitted_by?: string | null;
  created_at?: string;
  updated_at?: string;
  published_at?: string | null;
}

/** The body of `devPlatform.createListing`. */
export interface CreateListingInput {
  /** Labels the listing. Required. */
  name: string;
  /** Reverse-DNS namespace preventing name-squatting. Required. */
  namespace: string;
  summary?: string;
  /** agent | plugin | mcp_server (default plugin). */
  listing_type?: string;
  plugin_id?: string | null;
  submitted_by?: string | null;
}

/** The response of `devPlatform.listListings`. */
export interface MarketplaceListingList {
  listings: MarketplaceListing[];
}

/** Query filter for `devPlatform.listListings`. */
export interface ListingFilter extends RequestOpts {
  /** Filters to a single state. */
  state?: string;
  /** "public" returns only publicly-visible (approved) listings. */
  visibility?: string;
}

/** One mandatory security-review record behind an approval. */
export interface VettingReview {
  id: string;
  tenant_id?: string;
  listing_id?: string;
  /** pass | fail */
  verdict?: string;
  /** Scan results — capability match, dependency CVEs, exfiltration patterns. */
  checks?: JsonObject;
  reviewer?: string | null;
  notes?: string;
  created_at?: string;
}

/** The body of `devPlatform.recordVetting`. */
export interface RecordVettingInput {
  /** pass or fail. Required. */
  verdict: string;
  checks?: JsonObject;
  reviewer?: string | null;
  notes?: string;
}

/** The response of `devPlatform.recordVetting` — the review plus the updated listing. */
export interface VettingResult {
  review: VettingReview;
  listing: MarketplaceListing;
}

/** The response of `devPlatform.listVetting`. */
export interface VettingReviewList {
  reviews: VettingReview[];
}

// ---------------------------------------------------------------------------
// Usage metering (Module 51) + Qeet Pay hand-off
// ---------------------------------------------------------------------------

/** A recorded metered usage event. */
export interface UsageMeter {
  id: string;
  tenant_id?: string;
  metric?: string;
  quantity?: number;
  unit?: string;
  idempotency_key?: string | null;
  developer_key_id?: string | null;
  /** null = unbilled. */
  billed_at?: string | null;
  handoff_id?: string | null;
  recorded_at?: string;
}

/** The body of `devPlatform.recordUsageMeter`. */
export interface RecordUsageInput {
  /** api_call | agent_runtime_minutes | marketplace_txn (free text). Required. */
  metric: string;
  /** The metered quantity. Required. */
  quantity: number;
  /** The quantity unit (default "count"). */
  unit?: string;
  /** A retried request with the same key never double-meters. */
  idempotency_key?: string;
  developer_key_id?: string | null;
}

/** The response of `devPlatform.listUsageMeters`. */
export interface UsageMeterList {
  usage_meters: UsageMeter[];
}

/** One aggregated line in a billing hand-off. */
export interface HandoffLine {
  metric: string;
  unit: string;
  quantity: number;
  meter_count: number;
}

/** The response of `devPlatform.billingHandoff`. */
export interface BillingHandoffResponse {
  handoff_id?: string;
  meter_count: number;
  lines?: HandoffLine[];
  qeet_pay_base_url?: string;
  note?: string;
}

// ---------------------------------------------------------------------------
// Developer apps (Module 52)
// ---------------------------------------------------------------------------

/** A registered third-party developer app. */
export interface DeveloperApp {
  id: string;
  tenant_id?: string;
  name?: string;
  description?: string;
  redirect_uris?: string[];
  owner_principal_id?: string | null;
  /** sandbox | production */
  environment?: string;
  created_at?: string;
}

/** The body of `devPlatform.registerApp`. */
export interface RegisterAppInput {
  /** Labels the app. Required. */
  name: string;
  description?: string;
  redirect_uris?: string[];
  owner_principal_id?: string | null;
  /** sandbox | production (default sandbox). */
  environment?: string;
}

/** The response of `devPlatform.listApps`. */
export interface DeveloperAppList {
  apps: DeveloperApp[];
}

/**
 * The Qeet AI Developer Platform & Marketplace API (`/v1/devplatform`, Cluster
 * I): self-service developer API keys, MCP-native plugins, the marketplace with
 * its mandatory security-vetting gate, usage metering handed off to Qeet Pay,
 * and third-party developer apps.
 */
export class DevPlatformService {
  constructor(private readonly http: HttpClient) {}

  /** Returns the platform discovery document (`GET /v1/devplatform/`). */
  async discovery(opts: RequestOpts = {}): Promise<JsonObject> {
    return this.http.get<JsonObject>("/v1/devplatform/", { signal: opts.signal });
  }

  // Keys --------------------------------------------------------------------

  /** Mints a developer API key; the raw key is returned once in `key` (`POST /v1/devplatform/keys`). */
  async issueKey(input: IssueKeyInput, opts: RequestOpts = {}): Promise<IssueKeyResult> {
    required("name", input.name);
    return this.http.post<IssueKeyResult>("/v1/devplatform/keys", input, { signal: opts.signal });
  }

  /** Lists developer keys (`GET /v1/devplatform/keys`). The key hash cannot leak here. */
  async listKeys(opts: RequestOpts = {}): Promise<DeveloperKeyList> {
    return this.http.get<DeveloperKeyList>("/v1/devplatform/keys", { signal: opts.signal });
  }

  /** Revokes a developer key (`POST /v1/devplatform/keys/{id}/revoke`). */
  async revokeKey(id: string, opts: RequestOpts = {}): Promise<DeveloperKey> {
    required("id", id);
    return this.http.post<DeveloperKey>(`/v1/devplatform/keys/${encodeURIComponent(id)}/revoke`, undefined, { signal: opts.signal });
  }

  // Plugins -----------------------------------------------------------------

  /** Registers an MCP-native plugin (`POST /v1/devplatform/plugins`). */
  async registerPlugin(input: RegisterPluginInput, opts: RequestOpts = {}): Promise<Plugin> {
    required("name", input.name);
    required("mcp_endpoint", input.mcp_endpoint);
    return this.http.post<Plugin>("/v1/devplatform/plugins", input, { signal: opts.signal });
  }

  /** Lists plugins (`GET /v1/devplatform/plugins`). */
  async listPlugins(opts: RequestOpts = {}): Promise<PluginList> {
    return this.http.get<PluginList>("/v1/devplatform/plugins", { signal: opts.signal });
  }

  /** Fetches a plugin by ID (`GET /v1/devplatform/plugins/{id}`). */
  async getPlugin(id: string, opts: RequestOpts = {}): Promise<Plugin> {
    required("id", id);
    return this.http.get<Plugin>(`/v1/devplatform/plugins/${encodeURIComponent(id)}`, { signal: opts.signal });
  }

  // Marketplace -------------------------------------------------------------

  /** Submits a marketplace listing (state=submitted) (`POST /v1/devplatform/marketplace/listings`). */
  async createListing(input: CreateListingInput, opts: RequestOpts = {}): Promise<MarketplaceListing> {
    required("name", input.name);
    required("namespace", input.namespace);
    return this.http.post<MarketplaceListing>("/v1/devplatform/marketplace/listings", input, { signal: opts.signal });
  }

  /** Lists marketplace listings (`GET /v1/devplatform/marketplace/listings`). */
  async listListings(filter: ListingFilter = {}): Promise<MarketplaceListingList> {
    return this.http.get<MarketplaceListingList>("/v1/devplatform/marketplace/listings", {
      query: { state: filter.state, visibility: filter.visibility },
      signal: filter.signal,
    });
  }

  /** Enters the mandatory vetting pipeline (`POST /v1/devplatform/marketplace/listings/{id}/submit-for-review`). */
  async submitListingForReview(id: string, opts: RequestOpts = {}): Promise<MarketplaceListing> {
    required("id", id);
    return this.http.post<MarketplaceListing>(`/v1/devplatform/marketplace/listings/${encodeURIComponent(id)}/submit-for-review`, undefined, { signal: opts.signal });
  }

  /** Records a mandatory security review (`POST /v1/devplatform/marketplace/listings/{id}/vetting`). */
  async recordVetting(listingId: string, input: RecordVettingInput, opts: RequestOpts = {}): Promise<VettingResult> {
    required("id", listingId);
    required("verdict", input.verdict);
    return this.http.post<VettingResult>(`/v1/devplatform/marketplace/listings/${encodeURIComponent(listingId)}/vetting`, input, { signal: opts.signal });
  }

  /** Lists a listing's vetting history, newest first (`GET /v1/devplatform/marketplace/listings/{id}/vetting`). */
  async listVetting(listingId: string, opts: RequestOpts = {}): Promise<VettingReviewList> {
    required("id", listingId);
    return this.http.get<VettingReviewList>(`/v1/devplatform/marketplace/listings/${encodeURIComponent(listingId)}/vetting`, { signal: opts.signal });
  }

  /**
   * Approves (publishes) a listing — the Gap-5 gate
   * (`POST /v1/devplatform/marketplace/listings/{id}/publish`). Succeeds only
   * when the most recent vetting review passed; otherwise rejects with 409
   * `vetting_required`.
   */
  async publishListing(id: string, opts: RequestOpts = {}): Promise<MarketplaceListing> {
    required("id", id);
    return this.http.post<MarketplaceListing>(`/v1/devplatform/marketplace/listings/${encodeURIComponent(id)}/publish`, undefined, { signal: opts.signal });
  }

  // Usage -------------------------------------------------------------------

  /** Records a metered usage event (`POST /v1/devplatform/usage-meters`). */
  async recordUsageMeter(input: RecordUsageInput, opts: RequestOpts = {}): Promise<UsageMeter> {
    required("metric", input.metric);
    return this.http.post<UsageMeter>("/v1/devplatform/usage-meters", input, { signal: opts.signal });
  }

  /** Lists usage meters (`GET /v1/devplatform/usage-meters`). Pass `unbilled` to filter. */
  async listUsageMeters(params: { unbilled?: boolean } & RequestOpts = {}): Promise<UsageMeterList> {
    return this.http.get<UsageMeterList>("/v1/devplatform/usage-meters", {
      query: { unbilled: params.unbilled },
      signal: params.signal,
    });
  }

  /** Hands off unbilled usage to Qeet Pay (`POST /v1/devplatform/billing/handoff`). */
  async billingHandoff(opts: RequestOpts = {}): Promise<BillingHandoffResponse> {
    return this.http.post<BillingHandoffResponse>("/v1/devplatform/billing/handoff", undefined, { signal: opts.signal });
  }

  // Apps --------------------------------------------------------------------

  /** Registers a developer app (starts in the sandbox environment) (`POST /v1/devplatform/apps`). */
  async registerApp(input: RegisterAppInput, opts: RequestOpts = {}): Promise<DeveloperApp> {
    required("name", input.name);
    return this.http.post<DeveloperApp>("/v1/devplatform/apps", input, { signal: opts.signal });
  }

  /** Lists developer apps (`GET /v1/devplatform/apps`). */
  async listApps(opts: RequestOpts = {}): Promise<DeveloperAppList> {
    return this.http.get<DeveloperAppList>("/v1/devplatform/apps", { signal: opts.signal });
  }
}
