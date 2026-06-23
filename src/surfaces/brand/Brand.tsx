import { useStore } from '../../store/useStore';
import { buildDecision } from '../../lib/buildDecision';
import { computeLandedMargin } from '../../lib/landedMargin';
import { DEMO_NOW } from '../../lib/util';
import { PageHeader, Stat, Tag } from '../../components/primitives';
import type { Provenance } from '../../types';

const meas = (): Provenance => ({ basis: 'measured', source: 'brand-registry', asOf: DEMO_NOW });

export function Brand() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const addDecision = useStore((s) => s.addDecision);
  const openDecision = useStore((s) => s.openDecision);
  const sku = world.skus.find((s) => s.sellerId === sellerId)!;

  function takedown() {
    const lm = computeLandedMargin({ category: sku.category, sellingPricePaise: sku.pricePaise, qty: 1, weightGrams: sku.weightGrams, zone: sku.zone, returnPropensity: sku.returnPropensity });
    const d = buildDecision({
      sellerId, agentId: 'compliance', domainLabel: 'Brand / IP',
      title: 'File counterfeit takedown - 3 listings',
      rationale: '3 unauthorised listings are using your registered brand assets. Filing a takedown removes them; it is a policy action, so it routes to you.',
      evidence: [{ label: 'Infringing listings', value: '3', provenance: meas() }, { label: 'Brand registry', value: 'enrolled', provenance: meas() }, { label: 'Evidence pack', value: 'assembled', provenance: meas() }],
      options: [{ optionId: 'opt-a', label: 'File takedown on 3 listings', confidence: 0.8, landedMargin: lm, deltaPaise: 0, reversible: false, lowValue: true, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Brand registry',
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  return (
    <div>
      <PageHeader title="M26 - Brand Suite" sub="Brand-registry enrollment, IP/counterfeit takedowns, a storefront builder, A+ content, and brand analytics." right={<Tag tone="accent">Brand</Tag>} />

      <div className="mb-5 grid grid-cols-4 gap-3">
        <Stat label="Brand registry" value="Enrolled" accent="text-auto" />
        <Stat label="Share of voice" value="18%" sub="branded search" />
        <Stat label="A+ content" value="12 / 34 SKUs" accent="text-review" />
        <Stat label="Storefront visits" value="4,210" sub="last 30d" />
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">IP & counterfeit</h2>
          <div className="rounded-[10px] border border-review bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-text">3 infringing listings detected</span>
              <button onClick={takedown} className="rounded-md bg-review px-2.5 py-1 text-xs font-medium text-white hover:opacity-90">File takedown -&gt; review</button>
            </div>
            <div className="mt-1 text-[11px] text-mute">Evidence pack auto-assembled from your registered assets.</div>
          </div>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Brand analytics</h2>
          <div className="space-y-2">
            {[['Top search term', '"cotton kurta set"'], ['Branded vs unbranded', '38% / 62%'], ['Repeat-buyer rate', '24%']].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded-md border border-line bg-surface px-3 py-2 text-sm"><span className="text-mute">{k}</span><span className="font-mono text-xs text-dim">{v}</span></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
