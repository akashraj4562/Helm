import { useStore } from '../../store/useStore';
import { buildDecision } from '../../lib/buildDecision';
import { computeLandedMargin } from '../../lib/landedMargin';
import { reliableAtpForSku } from '../../lib/reliableAtp';
import { DEMO_NOW } from '../../lib/util';
import { PageHeader, Stat, Tag } from '../../components/primitives';
import { ReliabilityBar } from '../../components/ReliabilityBar';
import type { Provenance, Sku } from '../../types';

const meas = (): Provenance => ({ basis: 'measured', source: 'inventory', asOf: DEMO_NOW });
const proj = (c: number): Provenance => ({ basis: 'projected', confidence: c, source: 'forecasting', asOf: DEMO_NOW });
const CAP_UNITS = 200;

function coverDays(sku: Sku) {
  return Math.max(1, Math.round(sku.stock / 12)); // illustrative velocity ~12/day
}

export function Inventory() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const addDecision = useStore((s) => s.addDecision);
  const openDecision = useStore((s) => s.openDecision);
  const restockSku = useStore((s) => s.restockSku);

  const skus = world.skus.filter((s) => s.sellerId === sellerId && s.status === 'active');
  const lowStock = skus.filter((s) => coverDays(s) <= 6).sort((a, b) => coverDays(a) - coverDays(b));
  const totalUnits = skus.reduce((a, s) => a + s.stock, 0);
  const reservedUnits = skus.reduce((a, s) => a + s.reserved, 0);
  const atp = skus.map((s) => ({ s, a: reliableAtpForSku(s) }));
  const totalRaw = atp.reduce((x, e) => x + e.a.raw, 0);
  const totalPhantom = atp.reduce((x, e) => x + e.a.phantom, 0);
  const topPhantom = atp.filter((e) => e.a.phantom > 0).sort((x, y) => y.a.phantom - x.a.phantom).slice(0, 8);

  function lm(sku: Sku) {
    return computeLandedMargin({ category: sku.category, sellingPricePaise: sku.pricePaise, qty: 1, weightGrams: sku.weightGrams, zone: sku.zone, returnPropensity: sku.returnPropensity });
  }
  function autoRestock(sku: Sku) {
    const units = 60;
    const d = buildDecision({
      sellerId, agentId: 'inventory', domainLabel: 'Inventory',
      title: `Restocked ${sku.title} (+${units} units)`,
      rationale: `Fast-mover at ${coverDays(sku)} days of cover. Within the ${CAP_UNITS}-unit / Rs 50,000 cap, so it auto-executes.`,
      evidence: [
        { label: 'Days of cover', value: `${coverDays(sku)} days`, provenance: meas() },
        { label: 'Forecast (30d)', value: `${units * 5} units`, provenance: proj(0.86) },
        { label: 'Reorder cap', value: `${CAP_UNITS} units`, provenance: meas() },
      ],
      options: [{ optionId: 'opt-a', label: `Restock +${units} units`, confidence: 0.97, landedMargin: lm(sku), deltaPaise: 0, reversible: true, lowValue: true, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Inventory', sku: sku.sku,
    });
    addDecision(d);
    restockSku(sku.sku, units);
  }
  function reorderLarge(sku: Sku) {
    const units = 600;
    const d = buildDecision({
      sellerId, agentId: 'inventory', domainLabel: 'Inventory',
      title: `Reorder ${units} units of ${sku.title} (above cap)`,
      rationale: `Forecast supports a large reorder, but ${units} units exceeds the auto-restock cap, so it routes to you.`,
      evidence: [
        { label: 'Days of cover', value: `${coverDays(sku)} days`, provenance: meas() },
        { label: 'Forecast (30d)', value: `${units} units`, provenance: proj(0.88) },
        { label: 'Reorder cap', value: `${CAP_UNITS} units (exceeded)`, provenance: meas() },
      ],
      options: [
        { optionId: 'opt-a', label: `Reorder ${units} units`, confidence: 0.88, landedMargin: lm(sku), deltaPaise: 0, reversible: false, lowValue: false, recommended: true },
        { optionId: 'opt-b', label: 'Reorder 300 units', confidence: 0.8, landedMargin: lm(sku), deltaPaise: 0, reversible: false, lowValue: false },
      ],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Inventory / FBF inbound', guardrails: ['above_cap'], sku: sku.sku,
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  return (
    <div>
      <PageHeader title="M5 - Inventory Management" sub="Stock per SKU and FC (available vs reserved), reorder alerts and aging. Fast-movers restock within a cap automatically; large reorders route to review." right={<Tag tone="accent">Inventory</Tag>} />

      <div className="mb-5 grid grid-cols-4 gap-3">
        <Stat label="Total units" value={totalUnits.toLocaleString('en-IN')} />
        <Stat label="Reserved" value={reservedUnits.toLocaleString('en-IN')} sub="against open orders" />
        <Stat label="Low-stock SKUs" value={String(lowStock.length)} accent="text-review" />
        <Stat label="Phantom (do not promise)" value={String(totalPhantom)} sub={`of ${totalRaw} raw ATP`} accent="text-escalate" />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-text">Inventory Truth - what's safe to promise</h2>
      <div className="overflow-hidden rounded-[10px] border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-mute">
            <tr><th className="px-3 py-2 font-medium">SKU</th><th className="px-3 py-2 font-medium">Raw</th><th className="px-3 py-2 font-medium">Reliable</th><th className="px-3 py-2 font-medium">Phantom</th><th className="w-1/3 px-3 py-2 font-medium">Safe to promise</th></tr>
          </thead>
          <tbody className="bg-surface">
            {topPhantom.map(({ s, a }) => (
              <tr key={s.sku} className="border-t border-line">
                <td className="px-3 py-2 text-dim">{s.title}</td>
                <td className="px-3 py-2 font-mono text-xs text-mute">{a.raw}</td>
                <td className="px-3 py-2 font-mono text-xs text-auto">{a.reliable}</td>
                <td className="px-3 py-2 font-mono text-xs text-escalate">{a.phantom}</td>
                <td className="px-3 py-2"><ReliabilityBar raw={a.raw} reliable={a.reliable} /></td>
              </tr>
            ))}
            {topPhantom.length === 0 && <tr><td colSpan={5} className="px-3 py-4 text-center text-xs text-mute">No phantom stock - all sources reliable.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mb-6 mt-2 text-[11px] text-mute">Phantom = raw minus reliable ATP (returns not yet QC-passed, damaged-blocked, stale-feed and unreliable-source risk). Agents promise on reliable ATP, never raw.</div>

      <h2 className="mb-2 text-sm font-semibold text-text">Reorder alerts ({lowStock.length})</h2>
      <div className="overflow-hidden rounded-[10px] border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-mute">
            <tr><th className="px-3 py-2 font-medium">SKU</th><th className="px-3 py-2 font-medium">Available</th><th className="px-3 py-2 font-medium">Reserved</th><th className="px-3 py-2 font-medium">Cover</th><th className="px-3 py-2 font-medium text-right">Reorder</th></tr>
          </thead>
          <tbody className="bg-surface">
            {lowStock.slice(0, 10).map((s) => (
              <tr key={s.sku} className="border-t border-line">
                <td className="px-3 py-2 text-dim">{s.title}</td>
                <td className="px-3 py-2 font-mono text-xs text-dim">{s.stock}</td>
                <td className="px-3 py-2 font-mono text-xs text-mute">{s.reserved}</td>
                <td className="px-3 py-2"><span className={`font-mono text-xs ${coverDays(s) <= 3 ? 'text-escalate' : 'text-review'}`}>{coverDays(s)}d</span></td>
                <td className="px-3 py-2">
                  <div className="flex justify-end gap-1.5">
                    <button onClick={() => autoRestock(s)} className="rounded-md bg-auto px-2.5 py-1 text-xs font-medium text-white hover:opacity-90">Auto-restock +60</button>
                    <button onClick={() => reorderLarge(s)} className="rounded-md border border-accent bg-accent-bg px-2.5 py-1 text-xs text-accent hover:opacity-90">Reorder 600 -&gt; review</button>
                  </div>
                </td>
              </tr>
            ))}
            {lowStock.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-xs text-mute">All SKUs above the reorder point.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
