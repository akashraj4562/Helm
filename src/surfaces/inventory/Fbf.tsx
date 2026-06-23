import { formatINR } from '../../lib/format';
import { PageHeader, Stat, Tag } from '../../components/primitives';

export function Fbf() {
  return (
    <div>
      <PageHeader title="M21 - Fulfilment-by-Marketplace (FBF)" sub="FC allocation and multi-FC distribution, inbound ASN, storage fees, and lost/damaged-in-FC reimbursement." right={<Tag tone="accent">Inventory</Tag>} />

      <div className="mb-5 grid grid-cols-4 gap-3">
        <Stat label="In FBF" value="1,840 units" sub="across 3 FCs" />
        <Stat label="Storage fee (mo)" value={formatINR(1280000, { compact: true })} />
        <Stat label="Long-term storage" value={formatINR(240000, { compact: true })} accent="text-review" />
        <Stat label="FC reimbursement" value={formatINR(360000, { compact: true })} accent="text-pos" />
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">FC allocation</h2>
          <div className="overflow-hidden rounded-[10px] border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-mute">
                <tr><th className="px-3 py-2 font-medium">FC</th><th className="px-3 py-2 font-medium">Region</th><th className="px-3 py-2 font-medium">Units</th><th className="px-3 py-2 font-medium">Utilisation</th></tr>
              </thead>
              <tbody className="bg-surface">
                {[['BLR-1', 'South', '820', '74%'], ['BOM-2', 'West', '640', '61%'], ['DEL-1', 'North', '380', '48%']].map((r) => (
                  <tr key={r[0]} className="border-t border-line">
                    <td className="px-3 py-2 font-mono text-xs text-dim">{r[0]}</td>
                    <td className="px-3 py-2 text-dim">{r[1]}</td>
                    <td className="px-3 py-2 font-mono text-xs text-dim">{r[2]}</td>
                    <td className="px-3 py-2 font-mono text-xs text-mute">{r[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 text-[11px] text-mute">The Replenishment agent rebalances across FCs to cut zone shipping and enable Same-Day.</div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Inbound ASN</h2>
          <div className="rounded-[10px] border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm text-text">ASN-44120</span>
              <Tag tone="review">receiving</Tag>
            </div>
            <div className="mt-3 space-y-2">
              {[['Appointment', 'booked 24 Jun, 14:00', true], ['Barcoding / labelling', 'complete', true], ['Receiving', '180 of 200 received', false], ['Discrepancy', '20 units short - under review', false]].map(([k, v, ok], i) => (
                <div key={i} className="flex items-center justify-between text-xs">
                  <span className="text-mute">{k}</span>
                  <span className={ok ? 'text-auto' : 'text-review'}>{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
