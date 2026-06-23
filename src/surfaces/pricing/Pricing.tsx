import { useStore } from '../../store/useStore';
import { computeLandedMargin } from '../../lib/landedMargin';
import { formatINR } from '../../lib/format';
import { PageHeader, Tag } from '../../components/primitives';
import type { Sku } from '../../types';

function marginPct(sku: Sku) {
  return computeLandedMargin({ category: sku.category, sellingPricePaise: sku.pricePaise, qty: 1, weightGrams: sku.weightGrams, zone: sku.zone, returnPropensity: sku.returnPropensity }).marginPct;
}

export function Pricing() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const skus = world.skus.filter((s) => s.sellerId === sellerId && s.status === 'active').slice(0, 12);

  return (
    <div>
      <PageHeader title="M15 - Pricing (manual)" sub="Set prices by hand: MRP and selling price per SKU (single + bulk), with a Buy-Box indicator and a margin read. For automated rules-based repricing, use M25 Repricing & Buy-Box Engine." right={<Tag tone="accent">Pricing</Tag>} />

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-text">Prices ({skus.length})</h2>
            <div className="flex gap-1">
              <button className="rounded-md border border-line bg-surface-2 px-2.5 py-1 text-xs text-dim hover:border-line-strong">Bulk -5%</button>
              <button className="rounded-md border border-line bg-surface-2 px-2.5 py-1 text-xs text-dim hover:border-line-strong">Bulk +5%</button>
            </div>
          </div>
          <div className="overflow-hidden rounded-[10px] border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-mute">
                <tr><th className="px-3 py-2 font-medium">SKU</th><th className="px-3 py-2 font-medium">MRP</th><th className="px-3 py-2 font-medium">Selling</th><th className="px-3 py-2 font-medium">Floor</th><th className="px-3 py-2 font-medium">Margin</th><th className="px-3 py-2 font-medium">Buy-Box</th></tr>
              </thead>
              <tbody className="bg-surface">
                {skus.map((s) => {
                  const m = marginPct(s);
                  return (
                    <tr key={s.sku} className="border-t border-line">
                      <td className="px-3 py-2 text-dim">{s.title}</td>
                      <td className="px-3 py-2 font-mono text-xs text-mute line-through">{formatINR(s.mrpPaise)}</td>
                      <td className="px-3 py-2 font-mono text-xs text-text">{formatINR(s.pricePaise)}</td>
                      <td className="px-3 py-2 font-mono text-xs text-mute">{formatINR(s.floorPaise)}</td>
                      <td className="px-3 py-2 font-mono text-xs"><span className={m < 0.12 ? 'text-escalate' : 'text-auto'}>{Math.round(m * 100)}%</span></td>
                      <td className="px-3 py-2"><span className="h-2 w-2 inline-block rounded-full" style={{ background: s.buyBoxWon ? 'var(--auto)' : 'var(--review)' }} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Smart-pricing rules</h2>
          <div className="space-y-2 rounded-[10px] border border-line bg-surface p-4 text-sm">
            <Rule label="Floor" value="never below SKU floor" />
            <Rule label="Ceiling" value="<= MRP" />
            <Rule label="Auto-reprice band" value="+/- 8% to hold Buy-Box" />
            <Rule label="Margin guard" value="never below 12% landed" />
            <div className="pt-1 text-[11px] text-mute">Repricing within these rules auto-executes or routes for 1-tap; anything outside routes to review (M25).</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Rule({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-line pb-2 last:border-0">
      <span className="text-mute">{label}</span>
      <span className="text-dim">{value}</span>
    </div>
  );
}
