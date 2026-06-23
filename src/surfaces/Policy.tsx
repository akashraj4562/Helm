import { GATES } from '../lib/routeDecision';
import { PageHeader, Tag } from '../components/primitives';

const POLICIES = [
  { name: 'Auto-reprice fashion within +/-8% to hold Buy-Box', detail: 'Never below the Rs floor. Above the band routes to review.', status: 'live' },
  { name: 'Auto-file SPF for damaged returns under Rs 2,000', detail: 'Requires packing video + complete evidence within the claim window.', status: 'live' },
  { name: 'Never opt a SKU into a sale that drops landed margin below 12%', detail: 'Hard floor enforced in Simulate and event opt-in.', status: 'live' },
  { name: 'Auto-restock fast-movers up to 200 units / Rs 50,000', detail: 'Larger reorders route to review.', status: 'shadow' },
];

export function Policy() {
  return (
    <div>
      <PageHeader title="Policy Engine & Workflow Composer" sub="Policies and custom workflows are configuration, not code. Promote a new policy to shadow, watch predicted vs actual, then turn it live." />

      <div className="mb-6 grid grid-cols-4 gap-3">
        {([['Auto-execute', GATES.AUTO, 'text-auto'], ['1-tap', GATES.ONE_TAP, 'text-onetap'], ['Review', GATES.REVIEW, 'text-review'], ['Escalate', 0, 'text-escalate']] as const).map(([label, g, tone]) => (
          <div key={label} className="rounded-[10px] border border-line bg-surface px-4 py-3">
            <div className="text-[11px] uppercase tracking-wide text-mute">{label}</div>
            <div className={`mt-1 font-mono text-lg font-semibold ${tone}`}>{g ? `>= ${Math.round(g * 100)}%` : '< 75%'}</div>
          </div>
        ))}
      </div>

      <h2 className="mb-2 text-sm font-semibold text-text">Policies</h2>
      <div className="space-y-2">
        {POLICIES.map((pol) => (
          <div key={pol.name} className="flex items-start justify-between gap-4 rounded-[10px] border border-line bg-surface px-4 py-3">
            <div>
              <div className="text-sm text-text">{pol.name}</div>
              <div className="mt-0.5 text-xs text-mute">{pol.detail}</div>
            </div>
            {pol.status === 'live' ? <Tag tone="pos">live</Tag> : <Tag tone="review">promote-to-shadow</Tag>}
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-[10px] border border-review bg-review-bg px-4 py-3 text-sm text-text">
        <span className="font-medium text-review">In shadow:</span> the restock policy has run silently on 23 decisions - predicted vs actual tracking at 89% precision. Turn it live when you are satisfied.
      </div>
    </div>
  );
}
