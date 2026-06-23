import { useStore } from '../../store/useStore';
import { buildDecision } from '../../lib/buildDecision';
import { computeLandedMargin } from '../../lib/landedMargin';
import { formatINR } from '../../lib/format';
import { DEMO_NOW } from '../../lib/util';
import { PageHeader, Tag } from '../../components/primitives';
import type { DecisionOption, Provenance, Sku } from '../../types';

const meas = (): Provenance => ({ basis: 'measured', source: 'competitor-feed', asOf: DEMO_NOW });
const proj = (c: number): Provenance => ({ basis: 'projected', confidence: c, source: 'elasticity', asOf: DEMO_NOW });

const BAND = 0.08; // +/-8% repricing band

function priceModel(sku: Sku) {
  const competitor = Math.round(sku.pricePaise * (sku.buyBoxWon ? 1.03 : 0.97));
  const recommended = sku.buyBoxWon ? sku.pricePaise : Math.max(sku.floorPaise, competitor - 100);
  return { competitor, recommended };
}
function marginPctAt(sku: Sku, pricePaise: number) {
  return computeLandedMargin({ category: sku.category, sellingPricePaise: pricePaise, qty: 1, weightGrams: sku.weightGrams, zone: sku.zone, returnPropensity: sku.returnPropensity }).marginPct;
}

export function Repricing() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const addDecision = useStore((s) => s.addDecision);
  const openDecision = useStore((s) => s.openDecision);
  const skus = world.skus.filter((s) => s.sellerId === sellerId && s.status === 'active').slice(0, 10);
  const lost = skus.filter((s) => !s.buyBoxWon).length;

  function reprice(sku: Sku) {
    const { competitor, recommended } = priceModel(sku);
    const units = 5;
    const lm = (p: number) => computeLandedMargin({ category: sku.category, sellingPricePaise: p, qty: 1, weightGrams: sku.weightGrams, zone: sku.zone, returnPropensity: sku.returnPropensity });
    const recM = lm(recommended);
    const delta = Math.max(0, recM.netPaise) * units;
    const options: DecisionOption[] = [
      { optionId: 'opt-a', label: `Reprice to ${formatINR(recommended)} (recover Buy-Box)`, confidence: 0.91, landedMargin: recM, deltaPaise: delta, reversible: true, lowValue: true, recommended: true },
      { optionId: 'opt-b', label: `Hold at ${formatINR(sku.pricePaise)}`, confidence: 0.6, landedMargin: lm(sku.pricePaise), deltaPaise: 0, reversible: true, lowValue: true },
      { optionId: 'opt-c', label: `Match floor ${formatINR(sku.floorPaise)}`, confidence: 0.74, landedMargin: lm(sku.floorPaise), deltaPaise: Math.max(0, lm(sku.floorPaise).netPaise) * units, reversible: true, lowValue: true },
    ];
    const d = buildDecision({
      sellerId, agentId: 'pricing', domainLabel: 'Pricing',
      title: `Recover Buy-Box on ${sku.title} at ${formatINR(recommended)}`,
      rationale: `Lost the Buy-Box to a competitor at ${formatINR(competitor)}. A price within the +/-8% band and above your floor recovers it with positive landed margin.`,
      evidence: [
        { label: 'Competitor (Buy-Box)', value: formatINR(competitor), provenance: meas() },
        { label: 'Your price', value: formatINR(sku.pricePaise), provenance: meas() },
        { label: 'Floor', value: formatINR(sku.floorPaise), provenance: meas() },
        { label: 'Elasticity', value: '+18% units at the new price', provenance: proj(0.83) },
      ],
      options, recommendedOptionId: 'opt-a', writeBackTarget: 'Pricing', sku: sku.sku,
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  return (
    <div>
      <PageHeader title="M25 - Repricing & Buy-Box Engine (automated)" sub="Automate it: rules-based repricing within a band, competitor tracking, and Buy-Box diagnostics. In-band repricing is 1-tap; floor changes route to review. For one-off manual price edits, use M15 Pricing." right={<Tag tone="accent">Pricing</Tag>} />

      <div className="mb-5 grid grid-cols-4 gap-3">
        <div className="rounded-[10px] border border-line bg-surface px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-mute">Repricing band</div><div className="mt-1 font-mono text-lg font-semibold text-text">+/- {Math.round(BAND * 100)}%</div></div>
        <div className="rounded-[10px] border border-line bg-surface px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-mute">Buy-Box held</div><div className="mt-1 font-mono text-lg font-semibold text-auto">{skus.length - lost}/{skus.length}</div></div>
        <div className="rounded-[10px] border border-line bg-surface px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-mute">Recoverable</div><div className="mt-1 font-mono text-lg font-semibold text-review">{lost}</div></div>
        <div className="rounded-[10px] border border-line bg-surface px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-mute">Auto-reprice</div><div className="mt-1 text-sm text-dim">within band, above floor</div></div>
      </div>

      <div className="overflow-hidden rounded-[10px] border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-mute">
            <tr><th className="px-3 py-2 font-medium">SKU</th><th className="px-3 py-2 font-medium">Your price</th><th className="px-3 py-2 font-medium">Competitor</th><th className="px-3 py-2 font-medium">Recommended</th><th className="px-3 py-2 font-medium">Margin</th><th className="px-3 py-2 font-medium">Buy-Box</th><th className="px-3 py-2 font-medium"></th></tr>
          </thead>
          <tbody className="bg-surface">
            {skus.map((s) => {
              const { competitor, recommended } = priceModel(s);
              const m = marginPctAt(s, recommended);
              return (
                <tr key={s.sku} className="border-t border-line">
                  <td className="px-3 py-2 text-dim">{s.title}</td>
                  <td className="px-3 py-2 font-mono text-xs text-dim">{formatINR(s.pricePaise)}</td>
                  <td className="px-3 py-2 font-mono text-xs text-mute">{formatINR(competitor)}</td>
                  <td className="px-3 py-2 font-mono text-xs text-text">{formatINR(recommended)}</td>
                  <td className="px-3 py-2 font-mono text-xs"><span className={m < 0.12 ? 'text-escalate' : 'text-auto'}>{Math.round(m * 100)}%</span></td>
                  <td className="px-3 py-2">{s.buyBoxWon ? <Tag tone="pos">winning</Tag> : <Tag tone="review">lost</Tag>}</td>
                  <td className="px-3 py-2 text-right">
                    {s.buyBoxWon ? <span className="text-[11px] text-mute">holding</span> : <button onClick={() => reprice(s)} className="rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white hover:opacity-90">Recover</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
