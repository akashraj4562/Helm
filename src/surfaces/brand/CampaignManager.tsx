import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { brandWorld } from '../../lib/brandSeed';
import { formatINR } from '../../lib/format';
import { PageHeader, Stat, Tag } from '../../components/primitives';

// Brand-scope Campaign Manager (PRODUCT-REVIEW P2) - the same ads manager as M13, at brand scope:
// where a funnel-gap recommendation from AdAnalytics becomes a launched campaign.
const CAMPAIGNS = [
  { id: 'CMP-1', name: 'Baby Lotion - Consideration push', objective: 'Consideration', budget: 250000, spent: 182000, roas: 3.1, status: 'active' as const },
  { id: 'CMP-2', name: 'Brand Awareness - South metros', objective: 'Awareness', budget: 400000, spent: 356000, roas: 1.8, status: 'active' as const },
  { id: 'CMP-3', name: 'Festive Sponsored - top SKUs', objective: 'Purchase', budget: 600000, spent: 0, roas: 0, status: 'paused' as const },
];

export function CampaignManager() {
  const navigate = useNavigate();
  const bw = brandWorld();
  const brand = bw.brands.find((b) => b.id === useStore((s) => s.activeBrandId)) ?? bw.brands[0]!;
  const active = CAMPAIGNS.filter((c) => c.status === 'active');
  const spend = CAMPAIGNS.reduce((a, c) => a + c.spent, 0);
  const blendedRoas = active.length ? Math.round((active.reduce((a, c) => a + c.roas, 0) / active.length) * 10) / 10 : 0;

  return (
    <div>
      <PageHeader title="Campaign Manager" sub={`${brand.name}'s campaigns across the marketplace. A funnel gap in AdAnalytics becomes a launched campaign here - review-first, like every Helm decision.`} right={<Tag tone="accent">Brand</Tag>} />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <Stat label="Active campaigns" value={String(active.length)} sub={`${CAMPAIGNS.length} total`} />
        <Stat label="Spend (period)" value={formatINR(spend, { compact: true })} accent="text-dim" />
        <Stat label="Blended ROAS" value={`${blendedRoas}x`} accent={blendedRoas >= 2 ? 'text-pos' : 'text-review'} />
      </div>

      <div className="overflow-hidden rounded-[10px] border border-line">
        <div className="grid grid-cols-[2fr_1fr_1fr_1fr_0.8fr_0.8fr] gap-2 border-b border-line bg-surface-2 px-4 py-2 text-[10px] uppercase tracking-wide text-mute">
          <span>Campaign</span><span>Objective</span><span>Budget/day</span><span>Spent</span><span>ROAS</span><span>Status</span>
        </div>
        {CAMPAIGNS.map((c) => (
          <div key={c.id} className="grid grid-cols-[2fr_1fr_1fr_1fr_0.8fr_0.8fr] gap-2 border-b border-line bg-surface px-4 py-2.5 text-sm last:border-0">
            <span className="truncate text-dim">{c.name}</span>
            <span><Tag tone={c.objective === 'Awareness' ? 'mute' : c.objective === 'Consideration' ? 'review' : 'pos'}>{c.objective}</Tag></span>
            <span className="font-mono text-xs text-mute">{formatINR(c.budget, { compact: true })}</span>
            <span className="font-mono text-xs text-dim">{formatINR(c.spent, { compact: true })}</span>
            <span className="font-mono text-xs text-dim">{c.roas ? `${c.roas}x` : '-'}</span>
            <span><Tag tone={c.status === 'active' ? 'pos' : 'mute'}>{c.status}</Tag></span>
          </div>
        ))}
      </div>

      <button onClick={() => navigate('/adanalytics')} className="mt-4 flex items-center gap-2 rounded-[10px] border border-accent bg-accent-bg px-4 py-2.5 text-sm font-medium text-accent hover:opacity-90">
        Launch from a funnel gap - go to AdAnalytics <ArrowRight size={15} />
      </button>
      <div className="mt-2 text-[11px] text-mute">New campaigns ride the review-first drawer (ad spend is above the auto-cap); on approve they write back here and the ledger records predicted-vs-actual ROAS.</div>
    </div>
  );
}
