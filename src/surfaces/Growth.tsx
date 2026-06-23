import { useStore } from '../store/useStore';
import { computeLandedMargin } from '../lib/landedMargin';
import { ledgerStats } from '../lib/ledger';
import { iporFor } from '../lib/selectors';
import { formatINR } from '../lib/format';
import { PageHeader, Stat } from '../components/primitives';

export function Growth() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);

  const delivered = world.orders.filter((o) => o.sellerId === sellerId && o.state === 'DELIVERED');
  let revenue = 0;
  let net = 0;
  delivered.forEach((o) => {
    const m = computeLandedMargin({ category: o.category, sellingPricePaise: o.sellingPricePaise, qty: o.qty, weightGrams: o.weightGrams, zone: o.zone, returnPropensity: 0.1 });
    revenue += m.revenuePaise;
    net += m.netPaise;
  });
  const marginPct = revenue ? net / revenue : 0;
  const ledger = world.ledger.filter((l) => l.sellerId === sellerId);
  const stats = ledgerStats(ledger);
  const ipor = iporFor(world.orders, sellerId);

  return (
    <div>
      <PageHeader title="Growth & P&L" sub="The owner's P&L lens. The North-Star (IPOR) leads; landed margin and recovered Rs are the value beneath it - every number reconciles to the ledger (predicted vs actual)." />

      <div className="mb-6 grid grid-cols-5 gap-3">
        <Stat label="GMV (delivered)" value={formatINR(revenue, { compact: true })} sub={`${delivered.length} orders`} />
        <Stat label="Landed margin" value={`${Math.round(marginPct * 100)}%`} sub={formatINR(net, { compact: true })} accent="text-auto" />
        <Stat label="Recovered / protected" value={formatINR(stats.recoveredPaise, { compact: true })} sub={`${stats.count} closed decisions`} accent="text-pos" />
        <Stat label="Predicted-vs-landed" value={`${stats.precisionPct}%`} sub="ledger precision" />
        <Stat label="IPOR - North-Star" value={`${ipor.iporPct}%`} sub="perfect-order - promise integrity" accent="text-auto" />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-text">Projected vs landed (reconciled to the ledger)</h2>
      <div className="overflow-hidden rounded-[10px] border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-mute">
            <tr>
              <th className="px-3 py-2 font-medium">Metric</th>
              <th className="px-3 py-2 font-medium">Predicted</th>
              <th className="px-3 py-2 font-medium">Landed (actual)</th>
              <th className="px-3 py-2 font-medium">Precision</th>
            </tr>
          </thead>
          <tbody className="bg-surface">
            {ledger.slice(0, 9).map((l) => (
              <tr key={l.ledgerEntryId} className="border-t border-line">
                <td className="px-3 py-2 text-dim">{l.metric}</td>
                <td className="px-3 py-2 font-mono text-xs text-dim">{formatINR(l.predictedPaise)}</td>
                <td className="px-3 py-2 font-mono text-xs text-text">{formatINR(l.actualPaise)}</td>
                <td className="px-3 py-2 font-mono text-xs">
                  <span className={l.precisionPct >= 85 ? 'text-auto' : 'text-review'}>{l.precisionPct}%</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
