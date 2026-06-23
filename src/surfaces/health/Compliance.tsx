import { PageHeader, Tag } from '../../components/primitives';

const DOCS: [string, string, 'pos' | 'review' | 'neg'][] = [
  ['BIS certification (electronics)', 'valid to Mar 2027', 'pos'],
  ['FSSAI licence (grocery)', 'expires in 22 days', 'review'],
  ['Legal Metrology (packaged)', 'valid', 'pos'],
  ['EPR (plastic packaging)', 'valid', 'pos'],
  ['Hazmat declaration', 'not required', 'pos'],
  ['Age-gating (toys)', 'missing for 2 SKUs', 'neg'],
];

export function Compliance() {
  return (
    <div>
      <PageHeader title="M30 - Policy & Compliance Center" sub="Category compliance documents, violation tracking with an appeals workflow, and seller-agreement versioning." right={<Tag tone="accent">Compliance</Tag>} />

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Compliance documents</h2>
          <div className="space-y-2">
            {DOCS.map(([name, status, tone]) => (
              <div key={name} className="flex items-center justify-between rounded-[10px] border border-line bg-surface px-4 py-2.5">
                <span className="text-sm text-dim">{name}</span>
                <Tag tone={tone}>{status}</Tag>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Violations & notices</h2>
          <div className="space-y-2">
            <div className="rounded-[10px] border border-review bg-surface p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-text">Image-spec violation - 1 listing blocked</span>
                <Tag tone="review">appeal open</Tag>
              </div>
              <div className="mt-1 text-xs text-mute">Self-heal generated a compliant image; reactivation routed to review (Studio).</div>
            </div>
            <div className="rounded-[10px] border border-line bg-surface p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-text">Age-gating missing - 2 toy SKUs</span>
                <Tag tone="neg">action needed</Tag>
              </div>
              <div className="mt-1 text-xs text-mute">Upload the declaration to avoid suppression.</div>
            </div>
          </div>

          <h2 className="mb-2 mt-5 text-sm font-semibold text-text">Seller agreement</h2>
          <div className="flex items-center justify-between rounded-[10px] border border-line bg-surface px-4 py-3 text-sm">
            <span className="text-dim">v4.2 - effective 01 Jun 2026</span>
            <Tag tone="pos">accepted</Tag>
          </div>
        </div>
      </div>
    </div>
  );
}
