import { Phone, CalendarCheck } from 'lucide-react';
import { PageHeader, Tag } from '../../components/primitives';

const TICKETS: [string, string, string, 'open' | 'resolved'][] = [
  ['#T-3391', 'Payout C-JUN-1 on hold', 'Claims', 'open'],
  ['#T-3380', 'Weight-discrepancy dispute', 'Claims', 'open'],
  ['#T-3361', 'Bulk upload template question', 'General', 'resolved'],
];
const ESCALATION: [string, string, string][] = [
  ['Tier 1 - Support', 'SLA 24h', 'auto-resolved by copilot'],
  ['Tier 2 - KAM', 'SLA 8h', 'in progress'],
  ['Tier 3 - Category lead', 'SLA 4h', 'standby'],
];

export function Support() {
  return (
    <div>
      <PageHeader title="M18 - Support, KAM & Escalations" sub="Your Key Account Manager, ticketing, and an escalation matrix with SLAs. The copilot deflects routine support; the KAM gets agent-prepared briefs." right={<Tag tone="accent">Support</Tag>} />

      <div className="grid grid-cols-3 gap-6">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Key Account Manager</h2>
          <div className="rounded-[10px] border border-line bg-surface p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">RV</div>
              <div><div className="text-sm text-text">Ravi Verma</div><div className="text-[11px] text-mute">KAM - Fashion & Lifestyle</div></div>
            </div>
            <div className="mt-3 flex gap-2">
              <button className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-accent py-1.5 text-xs font-medium text-white hover:opacity-90"><Phone size={12} /> Request callback</button>
              <button className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-line py-1.5 text-xs text-dim hover:bg-surface-2"><CalendarCheck size={12} /> Book review</button>
            </div>
            <div className="mt-3 rounded-md border border-line bg-surface-2 px-3 py-2 text-[11px] text-dim">Advisory: opt 8 fashion SKUs into the Festive Sale; your late-dispatch is the one metric to watch this week.</div>
          </div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Tickets</h2>
          <div className="space-y-2">
            {TICKETS.map(([id, subj, cat, st]) => (
              <div key={id} className="rounded-[10px] border border-line bg-surface px-4 py-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-mute">{id}</span>
                  <Tag tone={st === 'open' ? 'review' : 'pos'}>{st}</Tag>
                </div>
                <div className="mt-0.5 text-sm text-dim">{subj}</div>
                <div className="text-[11px] text-mute">{cat}</div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Escalation matrix</h2>
          <div className="space-y-2">
            {ESCALATION.map(([tier, sla, status]) => (
              <div key={tier} className="rounded-[10px] border border-line bg-surface px-4 py-2.5">
                <div className="flex items-center justify-between"><span className="text-sm text-dim">{tier}</span><span className="font-mono text-[11px] text-mute">{sla}</span></div>
                <div className="text-[11px] text-mute">{status}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
