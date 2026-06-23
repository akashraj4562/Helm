import { useNavigate } from 'react-router-dom';
import { CalendarDays, Tag as TagIcon } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { PageHeader, Tag } from '../../components/primitives';

const COUPONS = [
  { code: 'KANHA10', detail: '10% off, min order Rs 999', uses: '142 used', status: 'live' },
  { code: 'FESTIVE15', detail: '15% off fashion, capped Rs 300', uses: '0 used', status: 'scheduled' },
];
const CALENDAR = [
  { date: '28 Jun', name: 'Weekend Flash Sale', kind: 'Seller deal' },
  { date: '02 Jul', name: 'Big Festive Sale - nomination opens', kind: 'Marketplace event' },
  { date: '15 Jul', name: 'Clearance - dead stock', kind: 'Seller deal' },
];

export function Promotions() {
  const navigate = useNavigate();
  const seller = useStore((s) => s.world.sellers.find((x) => x.sellerId === s.activeSellerId)!);
  const eligible = seller.health === 'healthy';

  return (
    <div>
      <PageHeader title="M14 - Promotions, Deals & Events" sub="Seller-funded coupons and deals, plus marketplace event participation - eligibility gated by account health and tier." right={<Tag tone="accent">Growth</Tag>} />

      <div className="mb-6 rounded-[10px] border border-line bg-surface p-4">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-text">Big Festive Sale <Tag tone="accent">Marketplace event</Tag></div>
            <p className="mt-1 max-w-xl text-xs text-mute">Nominate SKUs and set an event price. Eligibility requires healthy account status and Silver tier or above. Helm simulates the landed-margin and cash impact before you opt in.</p>
          </div>
          {eligible ? <Tag tone="pos">eligible - {seller.tier}</Tag> : <Tag tone="neg">not eligible - health below threshold</Tag>}
        </div>
        <button disabled={!eligible} onClick={() => navigate('/simulate')} className="mt-3 rounded-[10px] bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40">
          Nominate SKUs - simulate first -&gt;
        </button>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-text"><TagIcon size={14} /> Coupons & deals</h2>
          <div className="space-y-2">
            {COUPONS.map((c) => (
              <div key={c.code} className="flex items-center justify-between rounded-[10px] border border-line bg-surface px-4 py-3">
                <div>
                  <div className="font-mono text-sm text-text">{c.code}</div>
                  <div className="text-xs text-mute">{c.detail} - {c.uses}</div>
                </div>
                <Tag tone={c.status === 'live' ? 'pos' : 'review'}>{c.status}</Tag>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-text"><CalendarDays size={14} /> Promotions calendar</h2>
          <div className="space-y-2">
            {CALENDAR.map((e) => (
              <div key={e.name} className="flex items-center gap-3 rounded-[10px] border border-line bg-surface px-4 py-3">
                <span className="font-mono text-xs text-accent">{e.date}</span>
                <span className="flex-1 text-sm text-dim">{e.name}</span>
                <span className="text-[11px] text-mute">{e.kind}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
