import { ArrowRight } from 'lucide-react';
import { PageHeader } from '../components/primitives';

const LOOP = ['Sense', 'Evaluate', 'Decide', 'Execute', 'Learn'];
const CREW = [
  ['Listing', 'Catalog quality, content, dimensions'],
  ['Pricing', 'Price, Buy-Box, parity'],
  ['Inventory', 'Stock, reorder, multi-FC, dead stock'],
  ['Fulfilment', 'Cutoff & SLA prioritisation, dispatch'],
  ['Returns & Claims', 'Return triage, SPF/claims'],
  ['Finance', 'Payouts, fee & weight discrepancies, tax'],
  ['Logistics', 'Failed delivery, RTO risk'],
  ['Growth', 'Bids, budgets, keywords, creative'],
  ['Account Health', 'Metric breaches, RCA (advises only)'],
  ['Compliance', 'Category compliance, renewals'],
  ['Voice-of-Customer', 'Reviews & Q&A'],
];
const GOV = ['Auditability - every decision logged with provenance', 'Human-in-the-loop - review-first, nothing auto-acts on a person', 'Reversibility - auto-execute only what is small and reversible', 'Zero disruption - writes back to existing platform/ERP surfaces'];

export function Architecture() {
  return (
    <div>
      <PageHeader title="Architecture" sub="One decision engine, many surfaces. Every domain runs the same loop; one shared router and policy layer enforces the gates uniformly." />

      <div className="mb-6 flex items-center gap-2">
        {LOOP.map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div className="rounded-[10px] border border-line bg-surface px-4 py-3 text-sm font-medium text-text">{s}</div>
            {i < LOOP.length - 1 && <ArrowRight size={16} className="text-mute" />}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">The agent crew (11)</h2>
          <div className="space-y-1.5">
            {CREW.map(([name, owns]) => (
              <div key={name} className="flex items-center justify-between rounded-md border border-line bg-surface px-3 py-2">
                <span className="text-sm text-dim">{name}</span>
                <span className="text-xs text-mute">{owns}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Governance</h2>
          <div className="space-y-2">
            {GOV.map((g) => (
              <div key={g} className="rounded-md border border-line bg-surface px-3 py-2.5 text-sm text-dim">{g}</div>
            ))}
          </div>
          <div className="mt-4 rounded-[10px] border border-line bg-surface-2 px-4 py-3 text-xs text-mute">
            Production direction (not built here): an orchestrated agent swarm (LangGraph-style) over real marketplace + ERP/bank/courier adapters with an event pipeline. This build seeds the intelligence and renders it as real flows.
          </div>
        </div>
      </div>
    </div>
  );
}
