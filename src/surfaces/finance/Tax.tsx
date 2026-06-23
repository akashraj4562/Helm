import { useStore } from '../../store/useStore';
import { PageHeader, Tag } from '../../components/primitives';

export function Tax() {
  const seller = useStore((s) => s.world.sellers.find((x) => x.sellerId === s.activeSellerId)!);

  return (
    <div>
      <PageHeader title="M22 - Tax & GST Compliance" sub="GST returns, TCS/TDS reconciliation, e-invoicing and e-way bills - wired to the platform integrations." right={<Tag tone="accent">Finance</Tag>} />

      <div className="grid grid-cols-3 gap-4">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">GST returns</h2>
          <div className="space-y-2">
            {[['GSTR-1', 'May 2026', 'filed'], ['GSTR-3B', 'May 2026', 'filed'], ['GSTR-1', 'Jun 2026', 'due 11 Jul'], ['TCS reconciliation', 'May 2026', 'matched']].map((r, i) => (
              <div key={i} className="flex items-center justify-between rounded-[10px] border border-line bg-surface px-4 py-2.5">
                <span className="text-sm text-dim">{r[0]}<span className="ml-2 text-[11px] text-mute">{r[1]}</span></span>
                <Tag tone={r[2] === 'filed' || r[2] === 'matched' ? 'pos' : 'review'}>{r[2]}</Tag>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-[10px] border border-line bg-surface px-4 py-3 text-xs">
            <div className="mb-1 text-mute">TCS / TDS (this cycle)</div>
            <div className="flex items-center justify-between font-mono text-dim"><span>TCS @ 1%</span><span>collected & matched</span></div>
            <div className="flex items-center justify-between font-mono text-dim"><span>TDS @ 1%</span><span>certificate available</span></div>
          </div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">e-Invoicing</h2>
          <div className="rounded-[10px] border border-line bg-surface p-4">
            <div className="flex gap-3">
              <div className="grid h-20 w-20 shrink-0 grid-cols-5 grid-rows-5 gap-0.5 rounded bg-white p-1">
                {Array.from({ length: 25 }).map((_, i) => (<span key={i} className={(i * 7) % 3 === 0 ? 'bg-black' : 'bg-white'} />))}
              </div>
              <div className="text-xs">
                <div className="text-mute">IRN</div>
                <div className="break-all font-mono text-[11px] text-dim">a1b2c3d4e5f6...9z8y7x</div>
                <div className="mt-2 text-mute">e-Way bill</div>
                <div className="font-mono text-[11px] text-dim">EWB 4412 8890 1123</div>
              </div>
            </div>
            <div className="mt-3 text-[11px] text-mute">Generated per invoice at packing; the IRN + QR print on the label.</div>
          </div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Settings</h2>
          <div className="space-y-2 rounded-[10px] border border-line bg-surface p-4 text-sm">
            <Row k="GSTIN" v={seller.gstin} />
            <Row k="Registration" v={`${seller.state} (PPOB)`} />
            <Row k="APOB states" v="KA, MH, DL" />
            <Row k="Default HSN" v="6109 (apparel)" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between border-b border-line pb-2 last:border-0">
      <span className="text-mute">{k}</span>
      <span className="font-mono text-xs text-dim">{v}</span>
    </div>
  );
}
