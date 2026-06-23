import { useState } from 'react';
import { useStore } from '../store/useStore';
import { GATES } from '../lib/routeDecision';
import { ledgerStats } from '../lib/ledger';
import { iporFor } from '../lib/selectors';
import { buildDecision } from '../lib/buildDecision';
import { computeLandedMargin } from '../lib/landedMargin';
import { formatINR } from '../lib/format';
import { DEMO_NOW } from '../lib/util';
import { chiDragOnShi, chiFor, healthIndexLabel, shiFor } from '../lib/healthIndex';
import { scaleWorld } from '../lib/courierSeed';
import { PageHeader, Stat, Tag } from '../components/primitives';
import type { AgentId, Provenance, Tenant } from '../types';

const AGENTS: AgentId[] = ['listing', 'pricing', 'inventory', 'fulfilment', 'returns', 'finance', 'logistics', 'growth', 'health', 'compliance', 'voc'];
const SIGNAL = [
  { title: 'Cash-flow-aware sale planner (cross Finance x Pricing)', conf: 0.91, verdict: 'endorsed' },
  { title: 'Reliable-ATP promise gate as a default policy', conf: 0.88, verdict: 'endorsed' },
  { title: 'Regional-language Q&A auto-answer expansion', conf: 0.72, verdict: 'needs-evidence' },
  { title: 'One-click multi-channel price parity override', conf: 0.55, verdict: 'rejected' },
];
// Illustrative SHI distribution across the seller base (for the platform view).
const SHI_DIST = [38, 41, 44, 46, 48, 51, 52, 54, 55, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 82, 84, 86, 33, 36, 29, 42];
const SEGMENTS: [string, number, 'pos' | 'review' | 'neg' | 'accent'][] = [
  ['High-revenue - high-engagement (retain)', 6, 'pos'],
  ['High-revenue - low-engagement (defend)', 9, 'review'],
  ['Med/low-revenue - low-engagement (the growth target)', 23, 'accent'],
  ['New - moderate-engagement (activate)', 11, 'review'],
];
const DROPOFFS: [string, string, number][] = [
  ['Abandoned listing draft', 'Cotton Kurta Set - step 4 of 6 (media)', 0],
  ['Abandoned ads campaign', 'Sponsored - Home, budget unset (cross-device)', 1],
];
const meas = (): Provenance => ({ basis: 'measured', source: 'console', asOf: DEMO_NOW });

function pct(arr: number[], p: number): number {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]!;
}

export function ConsoleView() {
  const [tab, setTab] = useState<'kam' | 'platform' | 'success'>('kam');
  const world = useStore((s) => s.world);
  const addDecision = useStore((s) => s.addDecision);
  const openDecision = useStore((s) => s.openDecision);

  const tenantSellers = (tid: string) => world.sellers.filter((s) => s.tenantId === tid);
  const tIpor = (tid: string) => {
    const ss = tenantSellers(tid);
    const num = ss.reduce((a, s) => a + iporFor(world.orders, s.sellerId).numerator, 0);
    const den = ss.reduce((a, s) => a + iporFor(world.orders, s.sellerId).denominator, 0);
    return den ? Math.round((num / den) * 1000) / 10 : 100;
  };

  function tenantPolicy(t: Tenant) {
    const lm = computeLandedMargin({ category: 'home', sellingPricePaise: 50000, qty: 1, weightGrams: 500, zone: 'ZONAL', returnPropensity: 0.1 });
    const d = buildDecision({
      sellerId: tenantSellers(t.id)[0]?.sellerId ?? 's1', agentId: 'compliance', domainLabel: `Tenant policy / ${t.name}`,
      title: `Apply per-tenant policy for ${t.name}: hold promises to Reliable ATP`,
      rationale: `${t.name} runs its own policy set off the one engine. A tenant-wide Reliable-ATP gate affects all ${tenantSellers(t.id).length} of its sellers; tenant IPOR is ${tIpor(t.id)}%.`,
      evidence: [{ label: 'Tenant IPOR', value: `${tIpor(t.id)}%`, provenance: meas() }, { label: 'Sellers', value: String(tenantSellers(t.id).length), provenance: meas() }, { label: 'Commission model', value: t.commissionModel.replace('_', ' '), provenance: meas() }],
      options: [{ optionId: 'opt-a', label: 'Apply tenant-wide Reliable-ATP gate', confidence: 0.84, landedMargin: lm, deltaPaise: 0, reversible: true, lowValue: false, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Policy / tenant',
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  function reengage(label: string, detail: string) {
    const lm = computeLandedMargin({ category: 'home', sellingPricePaise: 50000, qty: 1, weightGrams: 500, zone: 'ZONAL', returnPropensity: 0.1 });
    const d = buildDecision({
      sellerId: 's1', agentId: 'growth', domainLabel: 'Seller success / re-engagement',
      title: `Re-engage stalled flow: ${label}`,
      rationale: `${detail}. The re-engagement agent pre-staged the remaining steps; one tap resumes it from the exact point left. High-intent drop-offs feed the monetization list (paid account management).`,
      evidence: [{ label: 'Stalled at', value: detail, provenance: meas() }, { label: 'Pre-staged', value: 'remaining steps drafted', provenance: meas() }],
      options: [{ optionId: 'opt-a', label: 'Resume + complete (review-first)', confidence: 0.8, landedMargin: lm, deltaPaise: 0, reversible: true, lowValue: true, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Seller workflows',
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  const atRisk = SHI_DIST.filter((v) => v < 40).length;

  return (
    <div>
      <PageHeader title="Console" sub="The marketplace side: keep sellers healthy (KAM), keep the engine calibrated (Platform-Admin), and grow the base (Seller Success)." />

      <div className="mb-5 flex w-fit gap-1 rounded-[10px] border border-line bg-surface p-1 text-sm">
        <TabBtn active={tab === 'kam'} onClick={() => setTab('kam')}>KAM</TabBtn>
        <TabBtn active={tab === 'platform'} onClick={() => setTab('platform')}>Platform-Admin</TabBtn>
        <TabBtn active={tab === 'success'} onClick={() => setTab('success')}>Seller Success</TabBtn>
      </div>

      {tab === 'kam' && (
        <div className="space-y-2">
          {world.sellers.map((s) => {
            const stats = ledgerStats(world.ledger.filter((l) => l.sellerId === s.sellerId));
            const ip = iporFor(world.orders, s.sellerId).iporPct;
            const needs = s.health !== 'healthy' || s.payoutOnHold;
            return (
              <div key={s.sellerId} className="flex items-center justify-between rounded-[10px] border border-line bg-surface px-4 py-3">
                <div>
                  <div className="flex items-center gap-2 text-sm text-text">{s.name} <Tag tone={s.sellerType === '1P' ? 'accent' : 'mute'}>{s.sellerType}</Tag> <span className="text-xs text-mute">{s.tier} - {s.city} - {s.tenantId}</span></div>
                  <div className="mt-0.5 text-xs text-mute">health {s.healthScore}/100 - IPOR {ip}% - SHI {shiFor(s, ip)} - {stats.count} recovered</div>
                </div>
                {needs ? <Tag tone="neg">needs intervention</Tag> : <Tag tone="pos">healthy</Tag>}
              </div>
            );
          })}
          <CourierPartnerHealth />
        </div>
      )}

      {tab === 'platform' && (
        <div className="space-y-5">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-text">Tenants (MaaS) - one engine, per-tenant policy</h3>
            <div className="space-y-2">
              {world.tenants.map((t) => (
                <div key={t.id} className="rounded-[10px] border border-line bg-surface p-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-sm text-text">{t.name}{t.whiteLabel && <Tag tone="accent">white-label</Tag>}{t.commissionModel === 'zero_commission' && <Tag tone="pos">0% commission</Tag>}</span>
                    <span className="flex items-center gap-3 text-xs text-mute"><span>IPOR <span className="font-mono text-auto">{tIpor(t.id)}%</span></span><span>{tenantSellers(t.id).length} sellers</span><button onClick={() => tenantPolicy(t)} className="rounded-md border border-review bg-review-bg px-2.5 py-1 text-xs text-review hover:opacity-90">Per-tenant policy -&gt; review</button></span>
                  </div>
                  {t.commissionModel === 'zero_commission' && (
                    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 rounded-md border border-line bg-surface-2 px-3 py-2 text-xs">
                      <span className="text-mute">Commission <span className="ml-1 font-mono text-dim">Rs 0</span></span>
                      <span className="text-mute">Ads revenue <span className="ml-1 font-mono text-pos">{formatINR(4200000, { compact: true })}</span></span>
                      <span className="text-mute">Tool + KAM fees <span className="ml-1 font-mono text-pos">{formatINR(1850000, { compact: true })}</span></span>
                      <span className="text-mute">Logistics margin <span className="ml-1 font-mono text-pos">{formatINR(2600000, { compact: true })}</span></span>
                      <span className="text-mute">Monetization is value-added, not commission</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-[10px] border border-line bg-surface p-4">
              <div className="mb-2 text-sm font-medium text-text">Confidence thresholds</div>
              <div className="space-y-1 font-mono text-xs text-dim"><div>auto-execute &gt;= {Math.round(GATES.AUTO * 100)}%</div><div>1-tap &gt;= {Math.round(GATES.ONE_TAP * 100)}%</div><div>review &gt;= {Math.round(GATES.REVIEW * 100)}%</div><div>escalate &lt; {Math.round(GATES.REVIEW * 100)}%</div></div>
              <div className="mt-4 mb-2 text-sm font-medium text-text">Agent health</div>
              <div className="grid grid-cols-2 gap-1.5 text-xs">{AGENTS.map((a) => <span key={a} className="flex items-center gap-1.5 text-dim"><span className="h-1.5 w-1.5 rounded-full" style={{ background: a === 'logistics' ? 'var(--review)' : 'var(--auto)' }} />{a}</span>)}</div>
            </div>
            <div className="rounded-[10px] border border-line bg-surface p-4">
              <div className="mb-2 text-sm font-medium text-text">Signal - AI build-next</div>
              <div className="space-y-2">{SIGNAL.map((s) => <div key={s.title} className="rounded-md border border-line bg-surface-2 px-3 py-2"><div className="flex items-center justify-between gap-2"><span className="text-xs text-dim">{s.title}</span><span className="font-mono text-[11px] text-text">{Math.round(s.conf * 100)}%</span></div><div className="mt-1"><Tag tone={s.verdict === 'endorsed' ? 'pos' : s.verdict === 'rejected' ? 'neg' : 'review'}>{s.verdict}</Tag></div></div>)}</div>
            </div>
          </div>
        </div>
      )}

      {tab === 'success' && (
        <div className="space-y-5">
          {/* SHI distribution */}
          <div>
            <h3 className="mb-2 text-sm font-semibold text-text">Seller Happiness Index (SHI) - distribution, not just the average</h3>
            <div className="mb-3 grid grid-cols-4 gap-3">
              <Stat label="Median SHI" value={String(pct(SHI_DIST, 50))} accent="text-auto" />
              <Stat label="P10 / P90" value={`${pct(SHI_DIST, 10)} / ${pct(SHI_DIST, 90)}`} sub="spread" />
              <Stat label="At-risk (SHI < 40)" value={String(atRisk)} accent="text-escalate" />
              <Stat label="Sellers" value={String(SHI_DIST.length)} />
            </div>
            <div className="flex items-end gap-1.5 rounded-[10px] border border-line bg-surface p-4" style={{ height: 110 }}>
              {[0, 20, 40, 60, 80].map((lo) => {
                const c = SHI_DIST.filter((v) => v >= lo && v < lo + 20).length;
                const h = Math.round((c / 12) * 70);
                return (
                  <div key={lo} className="flex flex-1 flex-col items-center justify-end">
                    <div className="w-full rounded-sm" style={{ height: Math.max(4, h), background: lo < 40 ? 'var(--escalate)' : lo < 60 ? 'var(--review)' : 'var(--auto)' }} />
                    <div className="mt-1 font-mono text-[10px] text-mute">{lo}-{lo + 20}</div>
                    <div className="font-mono text-[10px] text-dim">{c}</div>
                  </div>
                );
              })}
            </div>
            <div className="mt-1 text-[11px] text-mute">SHI = weighted blend of Order-Fulfilment, Return-Rate, sNPS, Engagement, Retention, Revenue-Growth across Cost/Experience/Growth. A few heavy users can skew the average - watch the distribution.</div>
          </div>

          {/* Courier Health Index - SCALE's L1 metrics kept SEPARATE from SHI (REVIEW-SCALE H) */}
          <div>
            <h3 className="mb-2 text-sm font-semibold text-text">Courier Health Index (CHI) - SCALE's L1 roll-up, kept separate from SHI/MHI</h3>
            <div className="space-y-2">
              {world.sellers.map((s) => {
                const ip = iporFor(world.orders, s.sellerId).iporPct;
                const chi = chiFor(world.orders, s.sellerId);
                const drag = chiDragOnShi(chi);
                return (
                  <div key={s.sellerId} className="flex items-center justify-between rounded-[10px] border border-line bg-surface px-4 py-2.5">
                    <span className="flex items-center gap-2 text-sm text-dim">{s.name} <Tag tone={s.sellerType === '1P' ? 'accent' : s.sellerType === 'D2C' ? 'pos' : 'mute'}>{s.sellerType}</Tag></span>
                    <span className="flex items-center gap-4 text-xs">
                      <span className="text-mute">{healthIndexLabel(s.sellerType)} <span className="ml-1 font-mono text-dim">{shiFor(s, ip)}</span></span>
                      <span className="text-mute">CHI <span className={`ml-1 font-mono ${chi < 70 ? 'text-escalate' : 'text-auto'}`}>{chi}</span></span>
                      {drag > 0 ? <Tag tone="review">dragging {healthIndexLabel(s.sellerType)} ~{drag} pts</Tag> : <Tag tone="pos">no drag</Tag>}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-1 text-[11px] text-mute">CHI = SLA-breach + COD-RTO + damage + delivery variance (SCALE L1). Kept out of the SHI blend so SHI stays seller-attributable; the bridge shows how courier performance drags the headline.</div>
          </div>

          <div className="grid grid-cols-2 gap-6">
            {/* segmentation */}
            <div>
              <h3 className="mb-2 text-sm font-semibold text-text">Segmentation - target the growth cohort</h3>
              <div className="space-y-2">
                {SEGMENTS.map(([label, n, tone]) => (
                  <div key={label} className="flex items-center justify-between rounded-[10px] border border-line bg-surface px-4 py-2.5">
                    <span className="text-sm text-dim">{label}</span>
                    <Tag tone={tone}>{n} sellers</Tag>
                  </div>
                ))}
              </div>
            </div>
            {/* re-engagement */}
            <div>
              <h3 className="mb-2 text-sm font-semibold text-text">Re-engagement - drop-offs to resume</h3>
              <div className="space-y-2">
                {DROPOFFS.map(([label, detail, crossDev]) => (
                  <div key={label} className="flex items-center justify-between gap-3 rounded-[10px] border border-line bg-surface px-4 py-2.5">
                    <div><div className="text-sm text-dim">{label}{crossDev ? <span className="ml-1 text-[10px] text-accent">cross-device</span> : ''}</div><div className="text-[11px] text-mute">{detail}</div></div>
                    <button onClick={() => reengage(label, detail)} className="shrink-0 rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white hover:opacity-90">Resume -&gt; review</button>
                  </div>
                ))}
              </div>
              <div className="mt-2 text-[11px] text-mute">Drop-off hotspots: new listing 32% - ads creation 28% - claims 15%. High-intent drop-offs feed the monetization list.</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Courier-partner performance & health on the KAM view (SCALE Chunk D).
function CourierPartnerHealth() {
  const w = scaleWorld();
  const rows = w.couriers
    .map((c) => {
      const cards = w.scorecards.filter((s) => s.courierId === c.id);
      const avg = cards.reduce((a, s) => a + s.score, 0) / Math.max(1, cards.length);
      const viol = w.slaContracts.filter((s) => s.courierId === c.id).reduce((a, s) => a + s.violations, 0);
      return { c, avg, viol };
    })
    .sort((a, b) => a.avg - b.avg);
  return (
    <div className="mt-3 border-t border-line pt-4">
      <h3 className="mb-2 text-sm font-semibold text-text">Courier-partner health (SCALE)</h3>
      <div className="space-y-2">
        {rows.map(({ c, avg, viol }) => (
          <div key={c.id} className="flex items-center justify-between rounded-[10px] border border-line bg-surface px-4 py-2.5">
            <span className="flex items-center gap-2 text-sm text-dim">{c.name}{c.penalized && <Tag tone="review">penalised</Tag>}{c.deprecatedRoutes?.length ? <Tag tone="neg">route deprecated</Tag> : null}</span>
            <span className="flex items-center gap-4 text-xs">
              <span className="text-mute">score <span className={`ml-1 font-mono ${avg < 0.8 ? 'text-escalate' : 'text-auto'}`}>{avg.toFixed(2)}</span></span>
              <span className="text-mute">SLA viol <span className={`ml-1 font-mono ${viol ? 'text-escalate' : 'text-mute'}`}>{viol}</span></span>
              <span className="text-mute">COD T+{c.codRemittanceLagDays}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={`rounded-md px-3 py-1.5 ${active ? 'bg-accent-bg text-accent' : 'text-dim hover:text-text'}`}>{children}</button>;
}
