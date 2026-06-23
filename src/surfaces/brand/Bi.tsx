import { useStore } from '../../store/useStore';
import { buildDecision } from '../../lib/buildDecision';
import { computeLandedMargin } from '../../lib/landedMargin';
import { DEMO_NOW } from '../../lib/util';
import { PageHeader, Stat, Tag } from '../../components/primitives';
import type { Provenance } from '../../types';

const proj = (c: number): Provenance => ({ basis: 'projected', confidence: c, source: 'bi', asOf: DEMO_NOW });
const meas = (): Provenance => ({ basis: 'measured', source: 'bi', asOf: DEMO_NOW });

export function Bi() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const addDecision = useStore((s) => s.addDecision);
  const openDecision = useStore((s) => s.openDecision);
  const sku = world.skus.find((s) => s.sellerId === sellerId)!;

  function actOpportunity() {
    const lm = computeLandedMargin({ category: sku.category, sellingPricePaise: sku.pricePaise, qty: 1, weightGrams: sku.weightGrams, zone: sku.zone, returnPropensity: sku.returnPropensity });
    const d = buildDecision({
      sellerId, agentId: 'growth', domainLabel: 'Business Intelligence',
      title: 'Act on opportunity: under-served "kurta set" keyword',
      rationale: 'Search demand is rising while your coverage is low. Expanding keyword coverage and a small bid lift captures it; a budget move routes to review.',
      evidence: [{ label: 'Search trend', value: '+34% / 30d', provenance: meas() }, { label: 'Your coverage', value: 'low', provenance: meas() }, { label: 'Projected GMV', value: '+Rs 38k / mo', provenance: proj(0.79) }],
      options: [{ optionId: 'opt-a', label: 'Expand coverage + lift bid', confidence: 0.79, landedMargin: lm, deltaPaise: 3800000, reversible: true, lowValue: false, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Ads',
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  return (
    <div>
      <PageHeader title="M27 - Business Intelligence & Insights" sub="Demand forecasting, category and competitor benchmarking, search-term reports and funnels - and an opportunity engine that turns an insight into a routable decision." right={<Tag tone="accent">Intelligence</Tag>} />

      <div className="mb-5 grid grid-cols-4 gap-3">
        <Stat label="Forecast (30d)" value="2,140 units" accent="text-text" />
        <Stat label="Conversion" value="3.8%" sub="vs 3.1% category" accent="text-auto" />
        <Stat label="Category rank" value="#7" sub="in Fashion" />
        <Stat label="Search impressions" value="182k" sub="last 30d" />
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Funnel (last 30d)</h2>
          <div className="space-y-2 rounded-[10px] border border-line bg-surface p-4">
            {[['Impressions', 100], ['Clicks', 22], ['Add to cart', 9], ['Purchase', 4]].map(([k, pct]) => (
              <div key={k as string} className="flex items-center gap-2 text-xs">
                <span className="w-24 text-mute">{k}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full bg-accent" style={{ width: `${pct}%` }} /></span>
                <span className="w-8 text-right font-mono text-mute">{pct}%</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Opportunity engine</h2>
          <div className="rounded-[10px] border border-accent bg-surface p-4">
            <div className="text-sm text-text">Under-served keyword: "kurta set"</div>
            <div className="mt-1 text-xs text-mute">Search +34% / 30d, your coverage low. Projected +Rs 38k GMV/mo.</div>
            <button onClick={actOpportunity} className="mt-3 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">Act on it -&gt; review</button>
          </div>
        </div>
      </div>
    </div>
  );
}
