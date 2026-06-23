import { Users } from 'lucide-react';
import { PageHeader, Tag } from '../../components/primitives';

// Audience Manager (PRODUCT-REVIEW P2) - the demographic/geographic/age signals that power every
// dimensional cut in AdAnalytics (Competitors vs Leaders, Gender, Age, Location).
const AUDIENCES = [
  { id: 'AUD-1', name: 'New parents - metros', size: '2.4M', age: '25-34', gender: 'All', geo: 'Metro', signals: ['searched baby care', 'viewed diapers', 'first-time category buyer'] },
  { id: 'AUD-2', name: 'Women 25-34 - South', size: '1.1M', age: '25-34', gender: 'Women', geo: 'South', signals: ['engaged-PPV on lotion', 'ratings-scroll', 'serviceability check'] },
  { id: 'AUD-3', name: 'Value-seekers - Tier 2/3', size: '3.8M', age: '25-44', gender: 'All', geo: 'Tier 2/3', signals: ['price-sorted', 'COD preference', 'coupon-applied'] },
  { id: 'AUD-4', name: 'Lapsed brand buyers', size: '320K', age: '30-44', gender: 'All', geo: 'Pan-India', signals: ['bought >90d ago', 'no repeat', 'viewed competitor'] },
];

export function Audiences() {
  return (
    <div>
      <PageHeader title="Audience Manager" sub="The audience signals behind every dimensional cut in AdAnalytics. Define a segment once; it powers the Competitors/Leaders, Gender, Age and Location lenses everywhere." right={<Tag tone="accent">Brand</Tag>} />
      <div className="grid grid-cols-2 gap-3">
        {AUDIENCES.map((a) => (
          <div key={a.id} className="rounded-[10px] border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-medium text-text"><Users size={14} className="text-accent" /> {a.name}</span>
              <span className="font-mono text-sm text-dim">{a.size}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Tag tone="mute">{a.age}</Tag><Tag tone="mute">{a.gender}</Tag><Tag tone="mute">{a.geo}</Tag>
            </div>
            <div className="mt-2 text-[11px] text-mute">Signals: {a.signals.join(' - ')}</div>
          </div>
        ))}
      </div>
      <div className="mt-3 text-[11px] text-mute">Audiences are first-party behavioural segments; AdAnalytics reads them measured. A recommendation scoped to a segment (e.g. "women 25-34, South") rides the same review-first drawer.</div>
    </div>
  );
}
