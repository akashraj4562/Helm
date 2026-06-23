import { Activity, ArrowUpRight } from 'lucide-react';
import { useStore } from '../store/useStore';
import { iporFor, isToday, needYouDecisions, todayCounts } from '../lib/selectors';
import { reliableAtpForSku } from '../lib/reliableAtp';
import { slaRiskQueue, SMART_TAG_LABEL } from '../lib/slaRisk';
import { trustedAutomationRate } from '../lib/metrics';
import { scaleWorld } from '../lib/courierSeed';
import { ledgerStats } from '../lib/ledger';
import { formatINR, relTimeIST } from '../lib/format';
import { DEMO_NOW } from '../lib/util';
import { MoneyDelta } from './primitives';
import { Term } from './Term';
import type { Decision } from '../types';

// The Decision Terminal rail, persona-keyed in CONTENT (PRODUCT-REVIEW P2 final): the Operator gets the
// operational cockpit (do the work), the Owner gets a value view (outcomes), the Admin/KAM gets a
// platform view (fleet health). Hidden for the Brand persona (AppShell `showRail`).
export function DecisionTerminalRail() {
  const viewAs = useStore((s) => s.viewAs);
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const open = useStore((s) => s.openDecision);

  const counts = todayCounts(world.decisions, sellerId);
  const needYou = needYouDecisions(world.decisions, sellerId);
  const autoFeed = world.decisions.filter((d) => d.sellerId === sellerId && d.status === 'AUTO_EXECUTED' && isToday(d)).slice(0, 7);
  const stats = ledgerStats(world.ledger.filter((l) => l.sellerId === sellerId));
  const ipor = iporFor(world.orders, sellerId);
  const skuAtp = world.skus.filter((s) => s.sellerId === sellerId).map(reliableAtpForSku);
  const rawTot = skuAtp.reduce((a, x) => a + x.raw, 0);
  const phantomPct = rawTot ? Math.round((skuAtp.reduce((a, x) => a + x.phantom, 0) / rawTot) * 100) : 0;
  const slaQ = slaRiskQueue(world.orders, sellerId);
  const tar = trustedAutomationRate(world.decisions, sellerId);

  const variant = viewAs === 'owner' ? 'value' : viewAs === 'admin' ? 'platform' : 'ops';
  const title = variant === 'value' ? 'Owner cockpit' : variant === 'platform' ? 'Platform cockpit' : 'Decision Terminal';

  return (
    <aside className="flex h-full w-[300px] shrink-0 flex-col border-l border-line bg-surface">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <Activity size={15} className="text-auto" />
        <span className="text-sm font-semibold text-text">{title}</span>
        <span className="ml-auto flex items-center gap-1 text-[11px] text-mute"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-auto" /> live</span>
      </div>

      {/* The single North-Star (IPOR) - on every persona's rail. */}
      <div className="border-b border-line bg-surface px-4 py-2.5 text-center">
        <div className="text-[10px] uppercase tracking-wide text-mute">North-Star - <Term>IPOR</Term></div>
        <div className={`font-mono text-2xl font-semibold ${ipor.iporPct >= 95 ? 'text-auto' : ipor.iporPct >= 90 ? 'text-review' : 'text-escalate'}`}>{ipor.iporPct}%</div>
        <div className="text-[10px] text-mute">perfect-order - promise integrity</div>
      </div>

      {variant === 'ops' && <OpsBody {...{ tar, stats, phantomPct, counts, slaQ, needYou: needYou.slice(0, 4), autoFeed, open }} />}
      {variant === 'value' && <ValueBody {...{ stats, needYou: needYou.slice(0, 3), open }} />}
      {variant === 'platform' && <PlatformBody {...{ sellers: world.sellers, needYou: needYou.slice(0, 3), open }} />}

      <div className="mt-auto border-t border-line px-4 py-3">
        <div className="mb-1 text-[11px] uppercase tracking-wide text-mute">Recently verified</div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-dim">{stats.count} closed - ledger</span>
          <MoneyDelta paise={stats.recoveredPaise} />
        </div>
      </div>
    </aside>
  );
}

type Q = ReturnType<typeof slaRiskQueue>;
type Stats = ReturnType<typeof ledgerStats>;

function OpsBody({ tar, stats, phantomPct, counts, slaQ, needYou, autoFeed, open }: { tar: number; stats: Stats; phantomPct: number; counts: ReturnType<typeof todayCounts>; slaQ: Q; needYou: Decision[]; autoFeed: Decision[]; open: (id: string) => void }) {
  return (
    <>
      <div className="grid grid-cols-3 gap-px border-b border-line bg-line text-center">
        <Kpi label="Automation" value={`${tar}%`} tone="text-auto" term="TAR" />
        <Kpi label="Precision" value={`${stats.precisionPct}%`} tone="text-text" />
        <Kpi label="Phantom" value={`${phantomPct}%`} tone="text-escalate" term="phantom" />
      </div>
      <div className="grid grid-cols-2 gap-px border-b border-line bg-line text-center">
        <Kpi label="Auto" value={String(counts.auto)} tone="text-auto" />
        <Kpi label="Need you" value={String(counts.needYou)} tone="text-review" />
      </div>
      <div className="border-b border-line px-4 py-2.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="uppercase tracking-wide text-mute">SLA risk - SCALE</span>
          <span className="flex items-center gap-2 font-mono"><span className="text-escalate">{slaQ.filter((q) => q.risk.severity === 'high').length} high</span><span className="text-review">{slaQ.filter((q) => q.risk.severity === 'med').length} med</span></span>
        </div>
        {slaQ[0] && <div className="mt-1 truncate text-[10px] text-mute">{slaQ[0].order.title} - {SMART_TAG_LABEL[slaQ[0].risk.tag]}</div>}
      </div>
      <NeedsHuman needYou={needYou} open={open} />
      <div className="flex-1 overflow-y-auto px-4 py-3">
        <div className="mb-2 flex items-center gap-1 text-[11px] uppercase tracking-wide text-mute"><ArrowUpRight size={12} /> Auto-executed - platform/ERP</div>
        <div className="space-y-1.5">
          {autoFeed.map((d) => (
            <div key={d.decisionId} className="rounded-md border border-line bg-surface px-2.5 py-1.5">
              <div className="line-clamp-1 text-xs text-dim">{d.title}</div>
              <div className="mt-0.5 flex items-center justify-between text-[10px] text-mute"><span>-&gt; {d.writeBackTarget}</span><span>{relTimeIST(d.createdAt, DEMO_NOW)}</span></div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function ValueBody({ stats, needYou, open }: { stats: Stats; needYou: Decision[]; open: (id: string) => void }) {
  return (
    <>
      <div className="border-b border-line bg-surface px-4 py-3 text-center">
        <div className="text-[10px] uppercase tracking-wide text-mute">Recovered / protected (ledger)</div>
        <div className="font-mono text-2xl font-semibold text-pos">{formatINR(stats.recoveredPaise, { compact: true })}</div>
        <div className="text-[10px] text-mute">{stats.precisionPct}% predicted-vs-actual precision</div>
      </div>
      <NeedsHuman needYou={needYou} open={open} label="Calls that need your judgment" />
      <div className="flex-1" />
    </>
  );
}

function PlatformBody({ sellers, needYou, open }: { sellers: { health: string; payoutOnHold: boolean }[]; needYou: Decision[]; open: (id: string) => void }) {
  const atRisk = sellers.filter((s) => s.health !== 'healthy' || s.payoutOnHold).length;
  const worst = scaleWorld().couriers.find((c) => c.penalized);
  return (
    <>
      <div className="grid grid-cols-2 gap-px border-b border-line bg-line text-center">
        <Kpi label="Sellers at risk" value={`${atRisk}/${sellers.length}`} tone="text-review" />
        <Kpi label="Agents healthy" value="10/11" tone="text-auto" />
      </div>
      <div className="border-b border-line px-4 py-2.5 text-[11px]">
        <div className="uppercase tracking-wide text-mute">Courier-partner health</div>
        {worst && <div className="mt-1 flex items-center justify-between"><span className="text-dim">{worst.name}</span><span className="text-escalate">penalised - route deprecated</span></div>}
      </div>
      <NeedsHuman needYou={needYou} open={open} label="Across the fleet - needs a human" />
      <div className="flex-1" />
    </>
  );
}

function NeedsHuman({ needYou, open, label = 'Needs a human now' }: { needYou: Decision[]; open: (id: string) => void; label?: string }) {
  return (
    <div className="border-b border-line px-4 py-3">
      <div className="mb-2 text-[11px] uppercase tracking-wide text-mute">{label}</div>
      <div className="space-y-1.5">
        {needYou.map((d) => (
          <button key={d.decisionId} onClick={() => open(d.decisionId)} className="flex w-full items-start justify-between gap-2 rounded-md border border-line bg-surface-2 px-2.5 py-1.5 text-left hover:border-line-strong">
            <span className="line-clamp-2 text-xs text-dim">{d.title}</span>
            <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: d.routingTier === 'ESCALATE' ? 'var(--escalate)' : 'var(--review)' }} />
          </button>
        ))}
        {needYou.length === 0 && <div className="text-xs text-mute">All clear.</div>}
      </div>
    </div>
  );
}

function Kpi({ label, value, tone, term }: { label: string; value: string; tone: string; term?: string }) {
  return (
    <div className="bg-surface px-2 py-2.5">
      <div className={`font-mono text-base font-semibold ${tone}`}>{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-mute">{term ? <Term k={term}>{label}</Term> : label}</div>
    </div>
  );
}
