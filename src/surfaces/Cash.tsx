import { useStore } from '../store/useStore';
import { formatINR, formatDateIST } from '../lib/format';
import { PageHeader, ProvenanceTag, Stat } from '../components/primitives';
import type { Provenance } from '../types';

const proj = (source: string, c: number): Provenance => ({ basis: 'projected', confidence: c, source, asOf: '' });
const meas = (source: string): Provenance => ({ basis: 'measured', source, asOf: '' });

export function Cash() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);

  const settlements = world.settlements.filter((s) => s.sellerId === sellerId);
  const available = settlements.filter((s) => s.status === 'paid' || s.status === 'processed').reduce((sum, s) => sum + s.netPaise, 0);
  const onHold = settlements.filter((s) => s.status === 'on_hold').reduce((sum, s) => sum + s.netPaise, 0);
  const returnReversals = world.returns.filter((r) => r.sellerId === sellerId).reduce((sum, r) => sum + r.amountPaise, 0);

  const flows: { label: string; date: string; amount: number; p: Provenance }[] = [
    ...settlements
      .filter((s) => s.status !== 'paid')
      .map((s) => ({ label: `Settlement ${s.cycleId} ${s.status === 'on_hold' ? '(held)' : 'inflow'}`, date: s.periodEnd, amount: s.status === 'on_hold' ? 0 : s.netPaise, p: meas('payouts') })),
    { label: 'FBF inbound restock (planned)', date: settlements[0]?.periodEnd ?? '', amount: -480000, p: proj('replenishment', 0.82) },
    { label: 'Pending return reversals', date: settlements[0]?.periodEnd ?? '', amount: -returnReversals, p: proj('returns', 0.78) },
    { label: 'Ad wallet recharge', date: settlements[0]?.periodEnd ?? '', amount: -150000, p: meas('wallet') },
  ];
  const saleConsumes = 620000;

  return (
    <div>
      <PageHeader title="Cash" sub="A seller portal is a working-capital tool. What is coming in, what is going out, and what you can deploy now - before you commit to a sale or a restock." />

      <div className="mb-6 grid grid-cols-3 gap-3">
        <Stat label="Capital available to deploy now" value={formatINR(available, { compact: true })} sub="settled + processing payouts" accent="text-auto" />
        <Stat label="Held (account health)" value={formatINR(onHold, { compact: true })} sub={onHold ? 'released on reinstatement' : 'nothing held'} accent={onHold ? 'text-escalate' : 'text-text'} />
        <Stat label="14-day projected position" value={formatINR(available - saleConsumes, { compact: true })} sub="if you join the Festive Sale" accent="text-review" />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-text">30-day cash-flow projection</h2>
      <div className="overflow-hidden rounded-[10px] border border-line">
        {flows.map((f, i) => (
          <div key={i} className="flex items-center justify-between border-b border-line bg-surface px-4 py-2.5 last:border-0">
            <span className="flex items-center gap-2 text-sm text-dim">
              <ProvenanceTag p={f.p} /> {f.label}
            </span>
            <span className="flex items-center gap-6">
              <span className="text-xs text-mute">{f.date ? formatDateIST(f.date) : '-'}</span>
              <span className={`w-24 text-right font-mono text-sm ${f.amount > 0 ? 'text-pos' : f.amount < 0 ? 'text-neg' : 'text-mute'}`}>
                {f.amount === 0 ? 'held' : formatINR(f.amount, { signed: true })}
              </span>
            </span>
          </div>
        ))}
      </div>

      <div className="mt-5 rounded-[10px] border border-review bg-review-bg px-4 py-3 text-sm text-text">
        <span className="font-medium text-review">Sale-event what-if:</span> joining the Festive Sale at 20% off consumes ~{formatINR(saleConsumes, { compact: true })} of working capital over 14 days
        (price drop + ad lift + pre-positioned inventory). Your capital position then is {formatINR(available - saleConsumes, { compact: true })}. Simulate the SKU-level cut in Simulate.
      </div>
    </div>
  );
}
