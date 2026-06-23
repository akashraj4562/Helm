import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Activity, Search } from 'lucide-react';
import { useStore } from '../store/useStore';
import type { World } from '../seed/generate';

// The site-wide copilot + search (PRODUCT-REVIEW P0-3). A typed ask resolves to a grounded route, a
// simulation, or a proposed decision in the drawer; it also searches orders/SKUs by id/title. Grounded
// keyword routing (the production direction is real NLU), but the routes/decisions are real.
type Resolved = { label: string; hint: string; act: () => void };

const KW: [RegExp, string, string][] = [
  [/buy.?box|repric|\bprice/, 'Repricing & Buy-Box', '/m/m25'],
  [/cutoff|dispatch|\bpick/, 'Cutoff & picking priority', '/m/m07'],
  [/\brto|courier|rout|\bsla|delivery|logistic/, 'Logistics - SCALE routing', '/scale'],
  [/claim|\bspf/, 'Claims (SPF)', '/m/m10'],
  [/return|robd/, 'Returns', '/m/m09'],
  [/payout|settle|reconcil|utr/, 'Payments & reconciliation', '/m/m11'],
  [/sale|discount|simulat|event|what.?if/, 'Simulate', '/simulate'],
  [/phantom|stock|inventor|\batp|reorder/, 'Inventory truth', '/m/m05'],
  [/health|breach|ipor|defect|scorecard/, 'Account health', '/m/m12'],
  [/brand|funnel|\bsov|advertis|adanaly|campaign/, 'AdAnalytics', '/adanalytics'],
  [/recover|\bwon\b|\bwins?\b|protect/, 'Wins', '/wins'],
  [/listing|catalog|studio|photo|attribute/, 'Studio', '/studio'],
  [/cash|working.?capital|\bloan/, 'Cash & working capital', '/cash'],
  [/tax|\bgst|tcs|tds|e-?invoice/, 'Tax & GST', '/m/m22'],
];

function resolve(q: string, world: World, navigate: (p: string) => void, open: (id: string) => void): Resolved | null {
  const s = q.toLowerCase().trim();
  if (!s) return null;
  // A proposed decision the ask can route straight into the drawer.
  if (/buy.?box/.test(s)) {
    const d = world.decisions.find((x) => x.agentId === 'pricing' && x.title.toLowerCase().includes('buy-box'));
    if (d) return { label: 'Recover Buy-Box', hint: 'opens the decision in the drawer', act: () => open(d.decisionId) };
  }
  for (const [re, label, path] of KW) if (re.test(s)) return { label, hint: `go to ${label}`, act: () => navigate(path) };
  // Entity search: order id / sku id / title.
  const o = world.orders.find((x) => x.orderId.toLowerCase() === s || x.title.toLowerCase().includes(s));
  if (o) return { label: `Order ${o.orderId} - ${o.title}`, hint: 'open in Orders', act: () => navigate('/m/m06') };
  const sk = world.skus.find((x) => x.sku.toLowerCase() === s || x.title.toLowerCase().includes(s));
  if (sk) return { label: `SKU ${sk.sku} - ${sk.title}`, hint: 'open in Inventory', act: () => navigate('/m/m05') };
  return null;
}

const SUGGESTED = ['Recover Buy-Box', 'Which COD lanes have the worst RTO', 'Simulate a 20% sale', 'What did we recover this week'];

export function AskPanel({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const world = useStore((s) => s.world);
  const open = useStore((s) => s.openDecision);
  const [q, setQ] = useState('');

  const r = resolve(q, world, navigate, open);
  function run(res: Resolved | null) {
    if (!res) return;
    res.act();
    onClose();
  }

  return (
    <>
      <button className="fixed inset-0 z-30" aria-label="Close" onClick={onClose} />
      <div className="absolute right-6 top-14 z-40 w-[420px] rounded-[10px] border border-line bg-surface-2 p-3 shadow-2xl">
        <div className="mb-2 flex items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-2">
          <Search size={14} className="shrink-0 text-mute" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && run(r)}
            placeholder="Ask or search - orders, SKUs, 'recover Buy-Box', 'worst RTO lanes'..."
            className="w-full bg-transparent text-[13px] text-text placeholder:text-mute focus:outline-none"
          />
        </div>

        {q && (
          <button
            onClick={() => run(r)}
            disabled={!r}
            className={`mb-2 flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-[13px] ${r ? 'border-accent bg-accent-bg text-accent hover:opacity-90' : 'border-line bg-surface text-mute'}`}
          >
            <span>{r ? <><span className="font-medium">{r.label}</span> <span className="text-mute">- {r.hint}</span></> : 'No match - try a module name, an order/SKU, or a topic.'}</span>
            {r && <ArrowRight size={14} className="shrink-0" />}
          </button>
        )}

        <div className="mb-1 flex items-center gap-1 text-[11px] text-mute"><Activity size={12} className="text-accent" /> {q ? 'or try' : 'Try one'}</div>
        <div className="space-y-1.5">
          {SUGGESTED.map((s) => (
            <button
              key={s}
              onClick={() => run(resolve(s, world, navigate, open))}
              className="flex w-full items-center justify-between gap-2 rounded-md border border-line bg-surface px-3 py-2 text-left text-[13px] text-dim hover:border-line-strong hover:text-text"
            >
              {s}
              <ArrowRight size={14} className="shrink-0 text-mute" />
            </button>
          ))}
        </div>
        <div className="mt-2 border-t border-line pt-2 text-[11px] text-mute">
          Answers are grounded in your seeded data; proposed actions route into the review drawer.
        </div>
      </div>
    </>
  );
}
