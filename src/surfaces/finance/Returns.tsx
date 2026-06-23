import { useStore } from '../../store/useStore';
import { formatINR } from '../../lib/format';
import { PageHeader, Stat, Tag } from '../../components/primitives';
import type { ReturnQc } from '../../types';

const QC_LABEL: Record<ReturnQc, string> = { resalable: 'Resalable -> restock', damaged: 'Damaged -> SPF', wrong_item: 'Wrong item -> fraud check', empty_box: 'Empty box -> fraud check', pending: 'QC pending' };
const QC_TONE: Record<ReturnQc, 'pos' | 'review' | 'neg' | 'mute'> = { resalable: 'pos', damaged: 'review', wrong_item: 'neg', empty_box: 'neg', pending: 'mute' };

export function Returns() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const returns = world.returns.filter((r) => r.sellerId === sellerId);
  const delivered = world.orders.filter((o) => o.sellerId === sellerId && (o.state === 'DELIVERED' || o.state.startsWith('RETURN') || o.state === 'REFUNDED')).length;
  const rate = delivered ? Math.round((returns.length / delivered) * 100) : 0;
  const qcCounts = (['resalable', 'damaged', 'wrong_item', 'empty_box'] as ReturnQc[]).map((q) => ({ q, n: returns.filter((r) => r.qc === q).length }));

  return (
    <div>
      <PageHeader title="M9 - Returns Management" sub="Return stages and QC on received returns: resalable restocks, damaged routes to SPF, wrong-item and empty-box go to fraud check." right={<Tag tone="accent">Returns</Tag>} />

      <div className="mb-5 grid grid-cols-4 gap-3">
        <Stat label="Open returns" value={String(returns.length)} />
        <Stat label="Return rate" value={`${rate}%`} accent={rate > 20 ? 'text-review' : 'text-text'} />
        <Stat label="Avg TAT" value="3.2 days" />
        <Stat label="Restocked value" value={formatINR(returns.filter((r) => r.qc === 'resalable').reduce((a, r) => a + r.amountPaise, 0), { compact: true })} accent="text-pos" />
      </div>

      <div className="mb-5 grid grid-cols-4 gap-3">
        {qcCounts.map(({ q, n }) => (
          <div key={q} className="rounded-[10px] border border-line bg-surface px-4 py-3">
            <div className="font-mono text-lg font-semibold text-text">{n}</div>
            <Tag tone={QC_TONE[q]}>{QC_LABEL[q]}</Tag>
          </div>
        ))}
      </div>

      <h2 className="mb-2 text-sm font-semibold text-text">Returns</h2>
      <div className="overflow-hidden rounded-[10px] border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-mute">
            <tr><th className="px-3 py-2 font-medium">Return</th><th className="px-3 py-2 font-medium">Order</th><th className="px-3 py-2 font-medium">Reason</th><th className="px-3 py-2 font-medium">QC</th><th className="px-3 py-2 font-medium">ROBD</th><th className="px-3 py-2 font-medium">Amount</th><th className="px-3 py-2 font-medium">Stage</th></tr>
          </thead>
          <tbody className="bg-surface">
            {returns.slice(0, 12).map((r) => (
              <tr key={r.returnId} className="border-t border-line">
                <td className="px-3 py-2 font-mono text-xs text-dim">{r.returnId}</td>
                <td className="px-3 py-2 font-mono text-xs text-mute">{r.orderId}</td>
                <td className="px-3 py-2 text-dim">{r.reason}</td>
                <td className="px-3 py-2"><Tag tone={QC_TONE[r.qc]}>{r.qc.replaceAll('_', ' ')}</Tag></td>
                <td className="px-3 py-2"><Tag tone={r.robd === 'clean' ? 'pos' : r.robd === 'fraud' ? 'neg' : 'review'}>{r.robd}</Tag></td>
                <td className="px-3 py-2 font-mono text-xs text-dim">{formatINR(r.amountPaise)}</td>
                <td className="px-3 py-2 text-xs text-dim">{r.stage}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
