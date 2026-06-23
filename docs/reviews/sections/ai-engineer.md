# AI Engineer Review -- Helm Seller Portal Spec

**Reviewer:** AI Engineer (Product Staff)
**Spec version:** SPEC-HELM.md (2026-06-22, owner-provided)
**Review scope:** AI architecture, confidence model, ledger, vision services, agent governance. Non-AI surfaces reviewed by other sections.
**Classification:** P0 = must resolve before scaffolding the shell+spine; P1 = must resolve before the relevant domain build begins.

---

## 1. The shared router claim: right architecture, underspecified contract

SPEC §2 states: "a single router + policy layer enforces the gates uniformly so no agent acts outside doctrine." This is the correct architectural call. The alternative -- each of the 11 agents independently evaluating whether its own action meets a confidence threshold -- is the classic failure mode: inconsistent gate application, agents that learn to drift their own thresholds, and policy logic duplicated 11 times with 11 divergence points.

**The claim is sound. The contract is missing.**

For the shared router to enforce doctrine uniformly, every agent must emit an identical Decision object. The spec never defines this object. Without it:

- The builder will invent different shapes per agent (the natural "let me just make this work" path).
- Seeded data will be inconsistent across agents, making the demo look stitched together.
- Retrofitting a uniform object post-scaffold is a high-cost structural rework -- exactly the kind of expensive AI integration seam that must be locked before the first line of application code is written.

**Proposed Decision object contract (canonical, all 11 agents emit this):**

```typescript
type RoutingTier = "auto" | "one-tap" | "review" | "escalate";

type InputProvenance = "measured" | "projected" | "seeded";

type LandedMarginInput = {
  label: string;           // e.g. "commission", "shipping", "returns_risk"
  value_inr: number;       // paisa-precise signed contribution
  provenance: InputProvenance;
  source: string;          // e.g. "fee_config_v3", "elasticity_model_2026Q2", "seed"
};

type LandedMarginImpact = {
  baseline_inr: number;
  delta_inr: number;
  net_inr: number;
  breakdown: LandedMarginInput[];
};

type DecisionOption = {
  option_id: string;
  label: string;
  confidence: number;          // 0.00-1.00, two decimal places
  confidence_method: string;   // e.g. "weighted_rule_ensemble_v1", "seed_static"
  landed_margin: LandedMarginImpact;
  policy_refs: string[];       // e.g. ["POL-REPRICE-001", "POL-FLOOR-MIN-MARGIN"]
  reversible: boolean;
  estimated_impact_label: string; // e.g. "+18% units, +₹2.1L GMV/wk"
};

type LedgerLink = {
  ledger_entry_id: string;     // populated after execution
  predicted_at: string;        // ISO-8601 IST
  actual_recorded_at?: string; // populated on learn step
  predicted_metric: string;    // e.g. "gmv_weekly_inr"
  predicted_value: number;
  actual_value?: number;
  precision_pct?: number;      // |predicted - actual| / actual, populated on learn
};

type Decision = {
  decision_id: string;                  // ULID or UUID
  domain: string;                       // e.g. "pricing", "replenishment", "claims"
  agent_id: string;                     // e.g. "agent-pricing-001"
  seller_id: string;
  sku_id?: string;
  triggered_by: string;                 // event_id from Sense feed
  created_at: string;                   // ISO-8601 IST
  routing_tier: RoutingTier;
  chosen_option_id?: string;            // null until decided
  options: DecisionOption[];
  evidence_refs: string[];              // IDs pointing to evidence store
  memory_overrides_applied: string[];   // override IDs from Memory service
  ledger: LedgerLink;
  status: "pending" | "approved" | "denied" | "overridden" | "auto-executed" | "escalated";
  resolved_by?: string;                 // user_id or "auto"
  resolved_at?: string;
};
```

**Why paisa-precise?** §1 doctrine: "Breakdowns must tie out to the paisa." A `number` in paise (integer) is safer than a float in rupees for Indian marketplace contexts. Implementation note: store all monetary values as integers in paise; render as ₹ with lakh/crore grouping in the UI.

**Why `confidence_method`?** Covered in detail in §2 below. The short answer: a confidence number without its derivation method is unauditable and uncalibratable.

**P0 flag: lock this contract before scaffolding.** The Decision object is the spine of the entire build. Every surface -- the Decisions queue, the evidence drawer, the ledger, the Today triage, the Terminal rail, the Architecture view -- renders from it. Define it in a shared types file (e.g. `src/types/decision.ts`) on day one.

---

## 2. Confidence as %: honesty and calibratability in a seeded-as-real build

The spec uses confidence as a first-class concept -- 97/90/75 gates, ≥85% ledger precision -- but never specifies how confidence is produced. This is the most consequential underspecification in the AI layer.

### The core problem

An LLM (or any generative model) asked "what is your confidence in this recommendation?" will produce a number that sounds plausible but is not calibrated. At temperature 0, Claude will say "92%" every time for a given prompt regardless of whether the underlying evidence supports 92% or 61%. That number is a stylistic output, not a probability estimate.

For a seeded-as-real build, this means: if agents produce confidence by asking an LLM "rate your confidence 0-100%," the demo will show numbers that feel real but are logically detached from the evidence, and the 97/90/75 gates will be crossing thresholds that have no ground-truth relationship to actual decision quality. The ledger's ≥85% precision target will be unmeasurable.

### Recommended approach for seeded-as-real (with a clean swap path to real models)

**Tier 1 -- Rule-ensemble confidence (primary method for most agents):**

Confidence is computed deterministically from a weighted ensemble of observable signals. The LLM is NOT asked to score confidence -- it is used only for text extraction and structured-output generation.

Example for the Pricing agent:

```typescript
type PricingConfidenceSignals = {
  buy_box_gap_pct: number;         // 0.0-1.0: how far below competitor price
  elasticity_estimate_quality: "measured" | "modeled" | "default";
  floor_clearance_pct: number;     // how far above the ₹ floor
  band_utilization_pct: number;    // how much of the allowed band is used
  historical_accuracy_30d: number; // ledger-derived: prior 30d precision for this SKU
  policy_conflicts: number;        // count of policy clauses touched
};

function computePricingConfidence(signals: PricingConfidenceSignals): number {
  // deterministic weighted formula -- weights are configurable business rules
  let c = 1.0;
  c -= (1 - signals.floor_clearance_pct) * 0.30;
  c -= signals.buy_box_gap_pct > 0.15 ? 0.20 : 0;
  c -= signals.elasticity_estimate_quality === "default" ? 0.15 : 0;
  c -= signals.elasticity_estimate_quality === "modeled" ? 0.05 : 0;
  c -= signals.policy_conflicts * 0.10;
  c = Math.max(0.50, Math.min(1.00, c));
  // ledger adjustment: if historical_accuracy_30d < 0.80, apply a discount
  if (signals.historical_accuracy_30d < 0.80) c *= 0.90;
  return Math.round(c * 100) / 100;
}
```

This produces confidence numbers that:
1. Are honest -- they reflect the actual quality of the input signals.
2. Are calibratable -- the weights are visible, auditable, and adjustable.
3. Gate correctly -- a decision with thin evidence (default elasticity + policy conflict) will naturally fall below 75% and escalate.
4. Feed the ledger meaningfully -- predicted_value from the engine vs. actual_value on settle gives a real precision estimate.

**Tier 2 -- Seeded static confidence for demo decisions:**

For decisions that are pre-seeded (not computed live), assign confidence using the same formula structure, seeded with realistic signal values. The key discipline: the seeded confidence must be consistent with the seeded routing tier. A decision seeded as "auto-executed" must have confidence >= 97. A decision seeded as "review" must have confidence in 75-96 range. A decision seeded as "escalated" must have confidence < 75. Inconsistency here breaks the demo's credibility.

**Tier 3 -- LLM-extracted evidence, rule-scored confidence:**

For agents that rely on NL understanding (Voice-of-Customer, Claims, Listing quality), the LLM extracts structured facts from text (review content, return reason, listing copy), and confidence is scored on the structured output, not on the LLM's self-assessment:

```typescript
// Claims agent example
// LLM extracts: { evidence_complete: boolean, packing_video_present: boolean,
//                 claim_window_days_remaining: number, amount_inr: number,
//                 defect_type: "damaged" | "short" | "lost" }
// Confidence is scored on the extraction output:
function computeClaimsConfidence(extraction: ClaimsExtraction): number {
  if (!extraction.evidence_complete) return 0.60;
  if (!extraction.packing_video_present) return 0.72;
  if (extraction.amount_inr > 2000) return 0.78; // routes to review per §7
  if (extraction.claim_window_days_remaining < 2) return 0.74;
  return 0.95; // complete evidence, small amount, window open
}
```

**The 97/90/75 gate mapping:**

| Tier | Confidence range | Meaning | Seeded signal profile |
|---|---|---|---|
| auto-execute | 0.97 - 1.00 | All signals high quality; well inside policy; small; reversible | Elasticity measured, floor clearance >20%, no policy conflicts |
| 1-tap assist | 0.90 - 0.96 | Good signals; one input modeled not measured | Elasticity modeled, floor clearance >10%, 0 policy conflicts |
| review | 0.75 - 0.89 | Meaningful uncertainty; or non-trivial ₹ impact; or policy touching | Default elasticity, or floor clearance <10%, or 1 policy ref |
| escalate | 0.00 - 0.74 | Thin evidence; policy violation risk; cross-authority; large ₹ | Evidence incomplete, or person-impacting, or above-cap |

**Ledger precision ≥85% target -- what this actually means:**

For each Decision that reaches the Learn step, the ledger stores:
- `predicted_value`: the forecasted metric (e.g. GMV/week, units/week, settlement amount) at decision time.
- `actual_value`: the observed metric N days later (e.g. 7 days for pricing, 30 days for replenishment, next settlement cycle for finance).
- `precision_pct = 1 - |predicted - actual| / actual`.

The ≥85% target means: across all ledger entries with a resolved actual, the median `precision_pct >= 0.85`. For a seeded demo, seed at least 20 ledger entries with resolved actuals that are plausibly close to their predictions (within 15% for pricing decisions, within 20% for replenishment, within 5% for reconciliation). This makes the ledger feel real. Seed 2-3 outlier entries where precision was poor, so the system shows "learning" by adjusting weights.

**P0 flag: the confidence derivation method must be specified before scaffolding.** If the builder reaches agents without this contract, they will use LLM self-scoring, and the result will be a demo with arbitrary confidence numbers that do not connect to the gate logic or the ledger. This is the single most expensive AI debt to carry.

---

## 3. The Landed-Margin engine as a deterministic service

SPEC §3 describes the engine correctly in concept. The spec needs a typed service contract so every agent calls the same function with the same interface, and the breakdown always ties to the paisa.

### Proposed service interface

```typescript
type FulfillmentModel = "self-ship" | "fbf" | "hybrid";

type LandedMarginRequest = {
  sku_id: string;
  seller_id: string;
  selling_price_paise: number;       // MRP or proposed price
  quantity: number;
  category_code: string;             // drives commission rate lookup
  fulfillment_model: FulfillmentModel;
  dim_weight_grams: number;          // from Vision service or declared
  destination_zone: number;          // 1-8, derived from pincode
  payment_mode: "prepaid" | "cod";
  return_propensity: number;         // 0.00-1.00, from Forecasting service
  ad_spend_per_unit_paise: number;   // from Ads agent or 0
  working_capital_days: number;      // payout_cycle_days + transit_days
  working_capital_cost_rate: number; // annualized, from Policy Engine config
  // provenance for non-measured inputs
  dim_weight_provenance: InputProvenance;
  return_propensity_provenance: InputProvenance;
  ad_spend_provenance: InputProvenance;
};

type LandedMarginResponse = {
  request_id: string;
  computed_at: string;               // ISO-8601 IST
  selling_price_paise: number;
  gross_margin_paise: number;        // before deductions
  net_margin_paise: number;          // after all deductions
  net_margin_pct: number;            // net / selling_price
  breakdown: LandedMarginInput[];    // each line: label, value_paise, provenance, source
  warnings: string[];                // e.g. "dim_weight is projected -- Vision not run"
  below_policy_floor: boolean;       // computed against seller's configured floor %
};
```

**The breakdown lines (Indian marketplace context, illustrative defaults):**

```
selling_price              +X,XXX.00  measured   seller_input
- commission               -  XXX.00  measured   fee_config (category-specific %)
- collection_fee           -   XX.00  measured   fee_config (~2% of selling price)
- fixed_fee                -   XX.00  measured   fee_config (per-order flat)
- shipping                 -  XXX.00  projected  zone_weight_matrix + dim_weight_service
- gst_on_fees              -   XX.00  measured   fee_config (18% on commission+collection+fixed)
- tcs_tds                  -   XX.00  measured   tax_config (TCS ~1%; TDS if applicable)
- returns_risk_adjusted    -   XX.00  projected  return_propensity * (return_cost + reversal)
- storage_fee              -   XX.00  measured   fbf_rate_config (if FBF)
- working_capital_cost     -   XX.00  projected  days * rate * selling_price
- ad_spend                 -   XX.00  projected  ads_agent_estimate
= net_margin               +  XXX.00  -- derived --
```

Every line carries its `provenance` tag. The UI renders "measured" lines in default color, "projected" lines with a visual indicator (e.g. a small dot or asterisk), and "seeded" lines with no special treatment since the whole demo is seeded. This is the "never fake precision" doctrine made visible.

**The AI integration seam -- where forecast inputs enter:**

The engine itself is deterministic and stateless (given its inputs, it produces the same output). The AI boundary is at two explicit seams:

1. `return_propensity` -- supplied by the Forecasting service. For seeded builds, this is a static number per SKU/category pair. For production, it is an ML model output. The `return_propensity_provenance` field makes the seam visible in every breakdown.

2. `dim_weight_grams` -- supplied by the Vision service (see §4 below). If Vision has not been run for this SKU, `dim_weight_provenance = "projected"` and the engine uses a category-default estimate, with a warning in the response.

3. `ad_spend_per_unit_paise` -- supplied by the Growth/Ads agent. At decision time this is the agent's estimate; it is always `provenance = "projected"` unless there is a prior settled cycle to draw from.

The engine must never call an LLM internally. It is a pure function. If an agent wants to explain the margin breakdown in natural language, that is an LLM call in the agent layer, not inside the engine.

**P1 flag (Pricing/Repricing domain, Step 4 of build order):** Wire the engine at repricing agent build time, not earlier. But define the TypeScript interface on Day 1 alongside the Decision object so all agents can type-check against it from the start.

---

## 4. Vision services: seeded vs real -- the believable seam

SPEC §3 describes two Vision capabilities: (a) dimension extraction (L x B x H + weight class) from product photos, and (b) image beautification + spec compliance. Both are described as shared intelligence services. Neither has a contract or a seam definition.

### Service (a): dimension extraction

**The production path:** A multimodal model (Claude, GPT-4V, or a fine-tuned DETR/ViT) receives an image and returns structured dimensions. This is technically feasible; Claude Sonnet with vision input can estimate approximate dimensions from contextual cues (product category, relative scale indicators) with moderate reliability.

**The seamed-as-real approach for the demo:**

```typescript
type VisionDimensionRequest = {
  image_ref: string;          // URL or base64
  product_category: string;   // context for calibration
  declared_dims?: {           // if seller already declared, used for validation
    l_mm: number;
    b_mm: number;
    h_mm: number;
    weight_grams: number;
  };
};

type VisionDimensionResult = {
  request_id: string;
  model_used: string;         // e.g. "seed_static_v1" or "claude-sonnet-4-6-vision"
  extracted: {
    l_mm: number;
    b_mm: number;
    h_mm: number;
    weight_class: "below_500g" | "500g-1kg" | "1-5kg" | "above_5kg";
    weight_grams_estimated: number;
  };
  per_field_confidence: {
    l_mm: number;             // 0.00-1.00
    b_mm: number;
    h_mm: number;
    weight_grams: number;
  };
  overall_confidence: number;
  warnings: string[];         // e.g. "single image; 3D reconstruction uncertain"
  dispute_risk: "low" | "medium" | "high"; // high if dims differ >15% from declared
};
```

**Per-field confidence contract:** This matters because the dims feed the Landed-Margin engine (shipping cost by zone x weight) and pre-empt weight-discrepancy disputes. If dimension confidence is low, the engine must flag the breakdown line as `projected` with a warning. Specifically:

- If `per_field_confidence.weight_grams < 0.80`, the engine uses category-default weight and marks shipping as `projected`.
- If `per_field_confidence.weight_grams >= 0.80`, the engine uses the Vision-extracted weight and marks shipping as `measured` (with source = "vision_dim_service").
- If `dispute_risk = "high"`, the Listing agent surfaces a "dimensions mismatch -- review before listing" warning.

**For the seeded build:** Seed each SKU with a static `VisionDimensionResult` stored in the seed data. The Studio flow in M19 calls `visionService.extractDimensions(image_ref)` which returns the seeded result. The UI shows the confidence values per field. This makes the flow feel real without running a model. The production swap path: replace the seeded return with an actual multimodal API call -- the contract is identical.

### Service (b): image beautification + spec compliance

**The seam here is simpler.** The spec compliance check (background, resolution, aspect ratio, text/watermark detection, fill ratio) can be implemented as a set of deterministic rules applied to image metadata + a lightweight WASM or Canvas API-based analysis. The AI component is the background removal / beautification (Rembg or similar OSS tool).

For the seeded demo, each image in the catalog has a pre-computed `compliance_status` record:

```typescript
type ImageComplianceResult = {
  image_id: string;
  checks: {
    background_mostly_white: boolean;
    resolution_min_1000px: boolean;
    fill_ratio_above_85pct: boolean;
    no_text_watermark: boolean;
    no_logo_border: boolean;
  };
  overall_compliant: boolean;
  violations: string[];
  auto_fixable: boolean;        // true if only background/crop fixes needed
  beautified_image_ref?: string; // populated after beautification run
};
```

**P1 flag (Listing domain + Studio, Step 2 of build order):** The Vision service interface must be defined at the same time as the Listing agent is built. The per-field confidence contract is load-bearing for the Landed-Margin engine's treatment of dim-weight inputs.

---

## 5. Ledger, Memory, and promote-to-shadow: the minimum for real flows

### Ledger (append-only predicted-vs-actual)

The spec describes the ledger as both an accounting record (owner's P&L) and a learning input. These are two distinct roles that share a backing store.

**Minimum ledger schema:**

```typescript
type LedgerEntry = {
  entry_id: string;              // ULID
  decision_id: string;           // FK to Decision
  agent_id: string;
  seller_id: string;
  domain: string;
  event_type: "prediction" | "actuals_recorded" | "precision_computed";
  // prediction fields (populated at Execute)
  predicted_metric: string;      // e.g. "gmv_7d_inr", "units_7d", "settlement_net_inr"
  predicted_value: number;
  predicted_at: string;          // ISO-8601 IST
  prediction_horizon_days: number; // when actual will be measurable
  confidence_at_prediction: number;
  // actuals fields (populated at Learn, after horizon elapsed)
  actual_value?: number;
  actual_recorded_at?: string;
  actual_source?: string;        // e.g. "settlement_cycle_2026-06-28", "order_deliver_event"
  // precision
  precision_pct?: number;        // populated when both predicted and actual exist
  // provenance chain
  landed_margin_snapshot_id: string; // ID of LandedMarginResponse at decision time
  policy_version: string;        // version of policy in effect at decision time
  created_at: string;
};
```

**What makes the ledger feel real (minimum for demo):**

1. Seed 30-50 completed entries with both `predicted_value` and `actual_value`, where precision_pct ranges from 0.78 to 0.97 across domains (not all perfect).
2. Seed 5-10 entries where precision_pct < 0.70 -- these are the "learning signal" that the Memory service should be showing as override candidates.
3. The Owner's "Growth & P&L" view renders a precision table per domain per month. If all entries show 95%+ precision, it looks fabricated. Mix it.
4. The "Learn" step in the Architecture view must show: a ledger entry moving from `prediction` to `actuals_recorded` to `precision_computed` -- this is the loop closing.

### Memory (overrides teach the system)

Memory is the mechanism by which a seller's override pattern modifies future recommendations. Without Memory, the system cannot "learn" from user behavior even in the demo.

**Minimum viable Memory model:**

```typescript
type MemoryOverride = {
  override_id: string;
  seller_id: string;
  domain: string;
  trigger_pattern: string;    // e.g. "sku_category=fashion AND margin_floor_pct<15"
  original_recommendation: string; // what the agent recommended
  override_action: string;    // what the seller did instead
  override_reason?: string;   // captured if seller types it in the drawer
  frequency: number;          // how many times this pattern has been overridden
  last_seen_at: string;
  auto_apply_threshold: number; // when frequency >= this, agent pre-adjusts
  status: "observing" | "suggested" | "auto-applied";
};
```

**What makes Memory feel real:** Seed 3-5 override records where `status = "auto-applied"` and the Decision object's `memory_overrides_applied` array points to them. The evidence drawer should render: "Policy adjusted based on 4 prior overrides in this category." This is the "overrides teach" claim made visible.

### Promote-to-shadow

This is the most architecturally complex of the three learning mechanisms. It requires a decision to be evaluated under both the live policy AND the shadow policy simultaneously, with the results compared in the ledger.

**Minimum for a convincing seeded flow:**

A shadow run does not need to execute -- it only needs to record what it *would have* done. The data model:

```typescript
type ShadowRun = {
  shadow_run_id: string;
  policy_id: string;            // the candidate policy
  seller_id: string;
  domain: string;
  started_at: string;
  status: "active" | "completed" | "promoted" | "rejected";
  decisions_evaluated: number;
  shadow_decisions: Array<{
    decision_id: string;        // the live decision
    shadow_recommendation: DecisionOption; // what shadow would have done
    live_recommendation: DecisionOption;   // what live did
    shadow_better: boolean;     // shadow_option.landed_margin.net_inr > live_option
    delta_inr: number;
  }>;
  summary: {
    shadow_win_rate: number;    // pct of decisions where shadow was better
    total_delta_inr: number;    // aggregate ₹ difference over observation window
    recommendation: "promote" | "reject" | "continue_observing";
  };
};
```

**For the demo:** Seed one `ShadowRun` with `status = "active"`, 12 decisions evaluated, a 67% shadow win rate, and a positive `total_delta_inr`. The Policy Engine surface shows a "Promote to live?" CTA with the evidence. This is enough to make the promote-to-shadow capability legible and compelling.

**P1 flag (Policy Engine, Step 7 of build order):** All three of these schemas must be seeded consistently with the Decision object's ledger links. A Decision whose `status = "auto-executed"` must have a ledger entry. A Decision whose `memory_overrides_applied` is non-empty must have a corresponding MemoryOverride record. Inconsistency in the seed data is what makes seeded demos feel fake.

---

## 6. Early AI integration seams -- costly to retrofit

These are the integration points where retrofitting after the domain is built would require structural rework. Flag them now.

| Seam | Risk if retrofitted | Fix: lock at scaffold time |
|---|---|---|
| Decision object contract (§1 above) | Every surface renders from it; inconsistent shapes = structural rework | Define `src/types/decision.ts` on Day 1 |
| Confidence derivation method (§2 above) | LLM self-scoring seeps in; gates become decorative | Define `ConfidenceMethod` enum and per-agent scoring function stubs on Day 1 |
| LandedMarginRequest/Response types (§3 above) | Each agent computes margin differently; breakdowns don't reconcile; paisa arithmetic breaks | Define `src/types/landed-margin.ts` on Day 1; wire stubs into all agent stubs before domain build |
| LedgerEntry schema (§5 above) | P&L view, Architecture view, Wins view all render from it; schema changes after seed = reseed cost | Define and migrate schema before seeding; seed consistently |
| Sense feed event shape | Agents subscribe to events; if event shapes diverge, agents cannot share a router | Define `SenseEvent` type before any agent processes events |
| Evidence store reference format | Decision.evidence_refs must resolve in the drawer; if evidence is agent-specific blobs, the shared drawer cannot render generically | Define `EvidenceRef` and a minimal `Evidence` type with a `render_type` discriminator |
| Vision service interface (§4 above) | Dims feed Landed-Margin; if Vision returns ad-hoc shapes, the engine cannot consume them | Define `VisionDimensionResult` before Listing domain (Step 2) |

**The Sense feed shape** deserves a specific note because the spec describes it ("an event feed ingests platform + seller-system signals") but never defines it. Every agent's evaluation step is triggered by a Sense event. If event shapes are defined per-agent, the shared router cannot inspect them generically to apply policy gates. Minimum:

```typescript
type SenseEvent = {
  event_id: string;
  event_type: string;          // e.g. "buy_box_lost", "stock_below_reorder", "return_received"
  seller_id: string;
  domain: string;              // which agent owns this event type
  occurred_at: string;         // ISO-8601 IST
  payload: Record<string, unknown>; // domain-specific; typed per event_type in a union
  priority: "critical" | "high" | "normal" | "low";
  source: string;              // e.g. "platform_api", "courier_webhook", "seed"
};
```

The `priority` field allows the router to surface critical events in Today and the Terminal rail without parsing domain-specific payloads.

---

## 7. Seeded-as-real fidelity: concrete techniques

### Technique 1: Confidence bands match routing tiers -- always

Every seeded Decision must satisfy: `confidence >= 0.97` if `routing_tier = "auto"`, `confidence in [0.90, 0.96]` if `routing_tier = "one-tap"`, `confidence in [0.75, 0.89]` if `routing_tier = "review"`, `confidence < 0.75` if `routing_tier = "escalate"`. A validator script should enforce this on seed load.

### Technique 2: Ledger entries must have plausible precision scatter

Seed precision_pct values with a realistic distribution per domain:

| Domain | Realistic median precision | Scatter |
|---|---|---|
| Reconciliation / Finance | 0.96-0.99 | Low (deterministic arithmetic) |
| Pricing / Buy-Box | 0.83-0.91 | Medium (elasticity model error) |
| Replenishment | 0.78-0.87 | Medium-high (demand forecast error) |
| Claims / SPF | 0.88-0.95 | Low-medium (threshold-based) |
| NDR / RTO | 0.75-0.85 | High (courier behavior variability) |

Flat high-precision across all domains is the tell of a fabricated demo.

### Technique 3: Evidence drawers must have breadth, not just correctness

The evidence drawer for a pricing decision should show: the buy-box gap signal (measured, with timestamp), the floor clearance (measured), the elasticity estimate (projected, with source "elasticity_model_2026Q2"), the relevant policy clause (POL-REPRICE-001), and the landed-margin breakdown. Not just "confidence: 94%, recommendation: lower price to ₹1,499." The breadth of evidence is what makes the review-first drawer feel like a real decision support system, not a chatbot wrapper.

### Technique 4: Write-backs must produce visible artifacts

When a seeded auto-executed decision is approved (or was auto-executed), the write-back must produce a visible artifact that can be cross-referenced:

- Pricing write-back: the SKU's price in the catalog matches the Decision's chosen_option
- Replenishment write-back: a purchase order record with a PO number exists
- Claims write-back: a Claim ID in M10 exists, traceable to the Decision
- Reconciliation write-back: a dispute record in M11 with a dispute reference number

If write-backs don't produce cross-referenceable artifacts, the "written back to platform/ERP" claim is decorative.

### Technique 5: The clean swap path to real models

For each AI service, the swap path must be one function replacement, not a schema migration:

- Confidence scoring: replace `computeXxxConfidence(signals)` with a model call that returns the same `number` -- the Decision object is unchanged.
- Landed-Margin forecasted inputs: replace `ForecastingService.getReturnPropensity(sku_id)` with a live model call -- the `LandedMarginRequest` type is unchanged.
- Vision dims: replace `visionService.extractDimensions(image_ref)` with a Claude vision API call -- the `VisionDimensionResult` type is unchanged.
- Sense events: replace seeded event injection with real webhook ingestion -- the `SenseEvent` type is unchanged.

All of this is only achievable if the interfaces are locked before the first domain is built.

---

## 8. Eval spec for the AI decision layer (minimum, per MAANG standards)

Before the shell+spine is considered shippable, the following eval checks must pass:

| Check | What it validates | Method |
|---|---|---|
| Decision routing consistency | All seeded Decisions satisfy the confidence-tier invariant | Schema validator on seed load |
| Ledger coverage | Every Decision with status != "pending" has a LedgerEntry | Referential integrity check |
| Margin breakdown sum | `sum(breakdown[].value_paise) == net_margin_paise` for every LandedMarginResponse | Arithmetic assertion |
| Provenance completeness | Every LandedMarginInput has a non-empty `source` | Schema validator |
| Memory-override cross-reference | Every decision_id in `memory_overrides_applied` has a corresponding MemoryOverride record | Referential integrity check |
| Vision confidence propagation | Any Decision from Listing agent where `dim_weight_provenance = "projected"` has `warnings` in its LandedMarginResponse | Integration test on seeded Listing decisions |
| Shadow run integrity | ShadowRun.decisions_evaluated == ShadowRun.shadow_decisions.length | Schema validator |

These are not aspirational tests. They are the minimum bar for the shell+spine to be demonstrable without embarrassing data inconsistencies. They should be written as a seed-validation script that runs on `npm run dev` startup (or equivalent).

---

## 9. Observability spec for the AI layer

For a seeded demo, observability is primarily about making the AI layer's behavior visible in the Architecture view. Minimum:

```typescript
type AgentRunLog = {
  run_id: string;
  agent_id: string;
  seller_id: string;
  triggered_by_event_id: string;
  started_at: string;
  completed_at: string;
  decision_id?: string;          // if a Decision was produced
  confidence_computed: number;
  routing_outcome: RoutingTier;
  landed_margin_engine_calls: number;
  memory_overrides_checked: number;
  policy_clauses_evaluated: number;
  status: "success" | "error" | "no_action";
  error_message?: string;
};
```

The Architecture view should render a live feed of `AgentRunLog` entries (seeded, refreshing on a timer for demo effect), with a drill-through into the Decision. This makes the Sense → Evaluate → Decide loop visible and legible for the portfolio audience.

---

## AI Engineer verdict: CONDITIONAL PASS

The spec's AI architecture doctrine is sound: shared router, confidence gates, landed-margin as spine, ledger as truth, memory as learning, promote-to-shadow as governance. The problem is not the doctrine -- it is that the contracts required to implement the doctrine identically across 11 agents are entirely absent from the spec. If the build begins without locking the Decision object, the confidence derivation method, the Landed-Margin service interface, and the Sense event shape, the result will be 11 agents that each implement their own version of the doctrine, which is the exact architectural failure the spec is designed to prevent.

Conditional pass: the P0 items below must be resolved before scaffolding begins. P1 items before the relevant domain.

---

## P0/P1 contributions

**P0-AI-1 -- Decision object contract undefined.** Define `Decision`, `DecisionOption`, `LandedMarginImpact`, `LedgerLink` TypeScript types in `src/types/decision.ts` before Day 1 scaffolding. All 11 agent stubs, the router, and every AI surface must import from this single source of truth.

**P0-AI-2 -- Confidence derivation method unspecified.** Specify that confidence is computed by a deterministic rule-ensemble per agent (not LLM self-scoring). Define the `ConfidenceMethod` discriminator and stub per-agent scoring functions before any agent is built. Lock the 97/90/75 gate boundaries as configuration constants, not magic numbers.

**P0-AI-3 -- Landed-Margin service interface absent.** Define `LandedMarginRequest` and `LandedMarginResponse` TypeScript types in `src/types/landed-margin.ts` on Day 1. The paisa-integer convention and the provenance tag per line item are non-negotiable for the "tie to the paisa" doctrine.

**P0-AI-4 -- Sense event shape undefined.** Define `SenseEvent` type before building the router. The router must be able to inspect `domain`, `priority`, and `seller_id` without parsing domain-specific payloads. Without this, the shared router cannot function as described.

**P1-AI-5 -- Vision service interface and per-field confidence contract (before Step 2: Listing domain + Studio).** Define `VisionDimensionRequest` and `VisionDimensionResult` with per-field confidence. Wire the confidence threshold into the Landed-Margin engine's treatment of dim-weight inputs (projected if below 0.80, measured if above). Without this, shipping cost breakdowns for Studio-originated listings will have undifferentiated provenance.

**P1-AI-6 -- LedgerEntry schema and seed consistency validation (before Step 2).** Define the LedgerEntry schema. Write a seed-validation script that enforces routing-tier/confidence invariants, ledger coverage, and margin-breakdown arithmetic. Seed 30-50 entries with realistic precision scatter (not flat high precision across all domains).

**P1-AI-7 -- Memory and ShadowRun models (before Step 7: Policy Engine).** Define `MemoryOverride` and `ShadowRun` types. Seed 3-5 auto-applied overrides cross-referenced in relevant Decisions. Seed one active ShadowRun with evidence supporting "Promote to live?" CTA.

**P1-AI-8 -- Evidence store reference format (before Step 2).** Define `EvidenceRef` and `Evidence` with a `render_type` discriminator so the shared evidence drawer can render evidence from any domain without agent-specific rendering logic. Without this, the "one drawer, 11 agents" architecture cannot be implemented as claimed.
