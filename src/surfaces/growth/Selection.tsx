import { useStore } from '../../store/useStore';
import { buildDecision } from '../../lib/buildDecision';
import { computeLandedMargin } from '../../lib/landedMargin';
import { DEMO_NOW } from '../../lib/util';
import { PageHeader, Stat, Tag } from '../../components/primitives';
import type { Provenance } from '../../types';

const meas = (): Provenance => ({ basis: 'measured', source: 'bi', asOf: DEMO_NOW });
const proj = (c: number): Provenance => ({ basis: 'projected', confidence: c, source: 'selection', asOf: DEMO_NOW });

type Whitespace = { vertical: string; searchVol: number; liveListings: number; saturationPct: number; asp: string; trend: string; gmv90: number };
const WHITESPACE: Whitespace[] = [
  { vertical: 'Bamboo kitchen organisers', searchVol: 18200, liveListings: 34, saturationPct: 12, asp: 'Rs 449-899', trend: '+41%', gmv90: 24000000 },
  { vertical: 'Cotton crib bedding sets', searchVol: 12600, liveListings: 51, saturationPct: 21, asp: 'Rs 699-1,299', trend: '+33%', gmv90: 18500000 },
  { vertical: 'Steel insulated bottles 1L', searchVol: 27100, liveListings: 120, saturationPct: 38, asp: 'Rs 399-749', trend: '+19%', gmv90: 14200000 },
];
const KEYWORDS = ['bamboo organiser', 'crib bedding set', 'insulated bottle', 'kitchen rack steel', 'baby quilt cotton'];
const BRANDS = ['HomeNest', 'LittleNap', 'ThermoSteel', 'Kuber', 'MeeMee'];

export function Selection() {
  const sellerId = useStore((s) => s.activeSellerId);
  const addDecision = useStore((s) => s.addDecision);
  const openDecision = useStore((s) => s.openDecision);

  function createListing(w: Whitespace) {
    const lm = computeLandedMargin({ category: 'home', sellingPricePaise: 69900, qty: 1, weightGrams: 500, zone: 'ZONAL', returnPropensity: 0.12 });
    const d = buildDecision({
      sellerId, agentId: 'listing', domainLabel: 'Selection / Catalog',
      title: `Create listing in whitespace: ${w.vertical}`,
      rationale: `${w.vertical} has ${(w.searchVol / 1000).toFixed(1)}k searches/mo against only ${w.liveListings} live listings (${w.saturationPct}% saturation) and is trending ${w.trend}. The Selection agent drafts a snap-to-live listing; new listings route to review.`,
      evidence: [
        { label: 'Search volume', value: `${(w.searchVol / 1000).toFixed(1)}k/mo`, provenance: meas() },
        { label: 'Live listings', value: String(w.liveListings), provenance: meas() },
        { label: 'Selection-saturation', value: `${w.saturationPct}% (low)`, provenance: meas() },
        { label: 'Projected GMV (90d)', value: `+Rs ${(w.gmv90 / 10000000).toFixed(2)}Cr`, provenance: proj(0.8) },
      ],
      options: [{ optionId: 'opt-a', label: 'Draft + create listing (review-first)', confidence: 0.85, landedMargin: lm, deltaPaise: w.gmv90, reversible: true, lowValue: false, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Catalog / Listings',
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  return (
    <div>
      <PageHeader title="Selection & Assortment" sub="What to sell next - not just how the current portfolio performs. The Selection agent finds low-saturation, high-demand whitespace and drafts a listing on approval." right={<Tag tone="accent">Growth</Tag>} />

      <div className="mb-6 grid grid-cols-4 gap-3">
        <Stat label="Category market size" value="Rs 1,840 Cr" sub="Home & Kitchen, trailing 6mo +14%" />
        <Stat label="Your share" value="0.3%" sub="of category GMV" />
        <Stat label="Whitespace verticals" value={String(WHITESPACE.length)} accent="text-auto" sub="low saturation, high demand" />
        <Stat label="Selection agent" value="3 drafts ready" accent="text-accent" />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-text">Whitespace - what to add next</h2>
      <div className="space-y-2">
        {WHITESPACE.map((w) => (
          <div key={w.vertical} className="rounded-[10px] border border-line bg-surface px-4 py-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 text-sm text-text">{w.vertical} <Tag tone="pos">{w.trend}</Tag></div>
                <div className="mt-0.5 font-mono text-[11px] text-mute">{(w.searchVol / 1000).toFixed(1)}k searches/mo - {w.liveListings} live listings - ASP {w.asp}</div>
              </div>
              <button onClick={() => createListing(w)} className="shrink-0 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">Create listing -&gt; review</button>
            </div>
            {/* demand vs supply (saturation) */}
            <div className="mt-2">
              <div className="mb-1 flex items-center justify-between text-[10px] text-mute"><span>demand vs supply (saturation {w.saturationPct}%)</span><span className="text-auto">{100 - w.saturationPct}% headroom</span></div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-auto" style={{ width: `${w.saturationPct}%` }} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-6">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Top search keywords</h2>
          <div className="flex flex-wrap gap-1.5">{KEYWORDS.map((k) => <Tag key={k} tone="mute">{k}</Tag>)}</div>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Top brands (share of category)</h2>
          <div className="flex flex-wrap gap-1.5">{BRANDS.map((b) => <Tag key={b} tone="accent">{b}</Tag>)}</div>
        </div>
      </div>
      <div className="mt-4 rounded-[10px] border border-line bg-surface-2 px-4 py-3 text-xs text-dim">
        <span className="font-medium text-text">Selection agent summary:</span> bamboo kitchen organisers is the strongest whitespace - 18.2k monthly searches against 34 listings (12% saturated) and trending +41%. One-click create drafts the listing through Studio; it routes to review before going live.
      </div>
    </div>
  );
}
