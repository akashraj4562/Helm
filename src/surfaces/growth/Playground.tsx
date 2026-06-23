import { useState } from 'react';
import { Target } from 'lucide-react';
import { PageHeader, Stat, Tag } from '../../components/primitives';

// Seller Playground (BUILD-PLAN-V2 S11 B) - a sharpened Simulate: pick a goal, mix recommendations,
// and see the COMBINED, inter-linked impact (recommendations compound; you cannot read combined ROI
// off the individual cards).
type Rec = { id: string; label: string; revPct: number; marginPts: number; note: string };
const RECS: Rec[] = [
  { id: 'reprice', label: 'Buy-Box repricing', revPct: 6, marginPts: 1, note: 'holds the Buy-Box at a better price' },
  { id: 'selection', label: 'Add 3 whitespace SKUs', revPct: 11, marginPts: 0, note: 'new demand from low-saturation verticals' },
  { id: 'speed', label: 'Opt into Next-Day', revPct: 7, marginPts: -1, note: 'higher conversion, a little more shipping' },
  { id: 'quality', label: 'Quality auto-fix (LQS)', revPct: 4, marginPts: 1, note: 'LQS -> ratings -> conversion, compounding' },
  { id: 'returns', label: 'Cut returns (defect loop)', revPct: 0, marginPts: 3, note: 'fewer reverse legs, better margin' },
  { id: 'ads', label: 'Ads optimization', revPct: 9, marginPts: -1, note: 'shift spend to 3.1x ROAS' },
];
const BASE_REV = 7710000; // Rs 77.1k base monthly revenue

export function Playground() {
  const [goal, setGoal] = useState<'profit' | 'revenue'>('profit');
  const [on, setOn] = useState<Record<string, boolean>>({ reprice: true, quality: true });

  const active = RECS.filter((r) => on[r.id]);
  // Compounding: revenue multiplies; a synergy bonus when >=3 recos are mixed (the inter-linked effect).
  const revMult = active.reduce((m, r) => m * (1 + r.revPct / 100), 1);
  const synergy = active.length >= 3 ? 0.04 * (active.length - 2) : 0;
  const projRev = Math.round(BASE_REV * revMult * (1 + synergy));
  const marginPts = active.reduce((a, r) => a + r.marginPts, 0);
  const baseMarginPct = 18;
  const projMarginPct = baseMarginPct + marginPts;
  const projProfit = Math.round(projRev * (projMarginPct / 100));
  const baseProfit = Math.round(BASE_REV * (baseMarginPct / 100));

  return (
    <div>
      <PageHeader title="Seller Playground" sub="Pick a goal, mix recommendations, and see the combined, inter-linked impact - because recommendations compound, and you cannot predict combined ROI from the individual cards." right={<Tag tone="accent">Owner</Tag>} />

      <div className="grid grid-cols-3 gap-4">
        {/* goal + levers */}
        <div className="space-y-4">
          <div className="rounded-[10px] border border-line bg-surface p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-text"><Target size={15} className="text-accent" /> Goal</div>
            <div className="flex gap-1 rounded-md border border-line bg-surface-2 p-1 text-xs">
              <button onClick={() => setGoal('profit')} className={`flex-1 rounded px-2 py-1 ${goal === 'profit' ? 'bg-accent-bg text-accent' : 'text-dim'}`}>Profitability</button>
              <button onClick={() => setGoal('revenue')} className={`flex-1 rounded px-2 py-1 ${goal === 'revenue' ? 'bg-accent-bg text-accent' : 'text-dim'}`}>Revenue growth</button>
            </div>
          </div>
          <div className="rounded-[10px] border border-line bg-surface p-4">
            <div className="mb-2 text-sm font-medium text-text">Recommendations</div>
            <div className="space-y-1.5">
              {RECS.map((r) => (
                <button key={r.id} onClick={() => setOn((o) => ({ ...o, [r.id]: !o[r.id] }))} className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-left text-xs ${on[r.id] ? 'border-accent bg-accent-bg' : 'border-line bg-surface-2'}`}>
                  <span className={on[r.id] ? 'text-text' : 'text-dim'}>{r.label}</span>
                  <span className="font-mono text-[10px] text-mute">+{r.revPct}% rev{r.marginPts ? ` ${r.marginPts > 0 ? '+' : ''}${r.marginPts}pt` : ''}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* impact canvas */}
        <div className="col-span-2">
          <div className="rounded-[10px] border border-line bg-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-medium text-text">Combined impact ({active.length} mixed)</span>
              {active.length >= 3 && <Tag tone="pos">+{Math.round(synergy * 100)}% compounding synergy</Tag>}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Stat label="Projected revenue" value={formatRs(projRev)} sub={`from ${formatRs(BASE_REV)}`} accent="text-pos" />
              <Stat label="Projected margin" value={`${projMarginPct}%`} sub={`from ${baseMarginPct}%`} accent={projMarginPct >= baseMarginPct ? 'text-auto' : 'text-review'} />
              <Stat label="Projected profit" value={formatRs(projProfit)} sub={`${goal === 'profit' ? 'goal metric' : 'from ' + formatRs(baseProfit)}`} accent="text-pos" />
            </div>
            <div className="mt-4 space-y-1.5">
              {active.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-md border border-line bg-surface-2 px-3 py-1.5 text-xs">
                  <span className="text-dim">{r.label}</span>
                  <span className="text-mute">{r.note}</span>
                </div>
              ))}
              {active.length === 0 && <div className="text-xs text-mute">Toggle recommendations to see the combined effect.</div>}
            </div>
            <div className="mt-3 rounded-md border border-line bg-surface-2 px-3 py-2 text-[11px] text-mute">
              Goal-seek: to hit a 25% profit lift, the Playground suggests adding "Cut returns" + "Selection" to your current mix. Compounding (LQS -&gt; ratings -&gt; conversion) means the whole is more than the sum.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatRs(paise: number): string {
  const r = paise / 100;
  if (Math.abs(r) >= 1e7) return `Rs ${(r / 1e7).toFixed(2)}Cr`;
  if (Math.abs(r) >= 1e5) return `Rs ${(r / 1e5).toFixed(2)}L`;
  if (Math.abs(r) >= 1e3) return `Rs ${(r / 1e3).toFixed(1)}k`;
  return `Rs ${r.toFixed(0)}`;
}
