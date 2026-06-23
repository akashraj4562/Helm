import { useState } from 'react';
import { useStore } from '../../store/useStore';
import { brandWorld } from '../../lib/brandSeed';
import { AdReports } from './AdReports';
import { AdTrends } from './AdTrends';
import { brandFunnel, brandedSearchIndex } from '../../lib/adFunnel';
import { benchmark, cohortFor } from '../../lib/cohorts';
import { buildDecision } from '../../lib/buildDecision';
import { computeLandedMargin } from '../../lib/landedMargin';
import { formatINR } from '../../lib/format';
import { DEMO_NOW } from '../../lib/util';
import { FunnelBar } from '../../components/FunnelBar';
import { PageHeader, Stat, Tag } from '../../components/primitives';
import type { BrandMetrics, BrandOpportunity, Provenance } from '../../types';

const proj = (c: number): Provenance => ({ basis: 'projected', confidence: c, source: 'adanalytics', asOf: DEMO_NOW });
const meas = (): Provenance => ({ basis: 'measured', source: 'first-party', asOf: DEMO_NOW });

export function AdAnalytics() {
  const activeBrandId = useStore((s) => s.activeBrandId);
  const setActiveBrand = useStore((s) => s.setActiveBrand);
  const addDecision = useStore((s) => s.addDecision);
  const openDecision = useStore((s) => s.openDecision);
  const [tab, setTab] = useState<'funnel' | 'reports' | 'trends'>('funnel');

  const bw = brandWorld();
  const brand = bw.brands.find((b) => b.id === activeBrandId) ?? bw.brands[0]!;
  const m = bw.metrics[brand.id]!;
  const f = brandFunnel(m);
  const isExt = brand.visibility === 'external';
  const onPlat = bw.brands.filter((b) => b.visibility === 'on_platform');
  const cohort = cohortFor(onPlat, brand.id);
  const avg = (sel: (mm: BrandMetrics) => number) => ({
    leader: Math.round(benchmark(cohort.leaders, (b) => sel(bw.metrics[b.id]!))),
    competitor: Math.round(benchmark(cohort.competitors, (b) => sel(bw.metrics[b.id]!))),
  });
  const awAvg = avg((mm) => mm.awarenessU), coAvg = avg((mm) => mm.considerationU), puAvg = avg((mm) => mm.purchaseU ?? 0);
  const totalAw = Math.max(m.awarenessU, awAvg.leader);

  const stages = [
    { label: 'Awareness', sub: 'viewed on home / search / browse', stage: f.awareness, a: awAvg },
    { label: 'Consideration', sub: 'viewed the product page', stage: f.consideration, a: coAvg },
    { label: 'Purchase', sub: 'purchased', stage: f.purchase, a: puAvg },
  ];

  function launch(o: BrandOpportunity) {
    const lm = computeLandedMargin({ category: brand.categoryId, sellingPricePaise: 50000, qty: 1, weightGrams: 300, zone: 'ZONAL', returnPropensity: 0.1 });
    const d = buildDecision({
      sellerId: brand.sellerIds[0] ?? 's1', agentId: 'growth', domainLabel: 'Growth / Ads (brand)',
      title: `Launch ${o.stage} campaign for ${brand.name}${o.keyword ? ` on "${o.keyword}"` : ''}`,
      rationale: `${o.summary} Launching a ${o.stage.toLowerCase()} campaign on this gap is projected to add ${formatINR(o.projectedLiftPaise, { compact: true })}. Ad spend is above the auto-cap, so it routes to you.`,
      evidence: [
        { label: 'Gap vs leaders', value: `${o.gapPts} pts (${o.isPaidGap ? 'paid' : 'organic'})`, provenance: meas() },
        { label: 'Dimension', value: o.dimension, provenance: meas() },
        ...(o.keyword ? [{ label: 'Keyword', value: o.keyword, provenance: meas() }] : []),
        { label: 'Projected lift', value: formatINR(o.projectedLiftPaise, { compact: true }), provenance: proj(o.confidence) },
      ],
      options: [{ optionId: 'opt-a', label: `Launch via Campaign Manager${o.keyword ? ` - keyword "${o.keyword}"` : ''}`, confidence: o.confidence, landedMargin: lm, deltaPaise: o.projectedLiftPaise, reversible: true, lowValue: false, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Campaign Manager (M13)', guardrails: ['above_cap'],
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  const opps = bw.opportunities.filter((o) => !isExt || o.stage !== 'Purchase');

  return (
    <div>
      <PageHeader
        title="AdAnalytics"
        sub="Your brand's full-funnel report card across the marketplace - awareness to purchase, organic and paid, benchmarked against leaders and competitors."
        right={
          <div className="flex items-center gap-2">
            <Tag tone={isExt ? 'review' : 'pos'}>{isExt ? 'external - purchase modelled' : 'on-platform - full funnel'}</Tag>
            <select value={activeBrandId} onChange={(e) => setActiveBrand(e.target.value)} className="rounded-md border border-line bg-surface-2 px-2 py-1 text-xs text-dim outline-none hover:border-line-strong focus:border-accent">
              {bw.brands.map((b) => <option key={b.id} value={b.id} className="bg-surface text-text">{b.name} (#{b.gmvRank})</option>)}
            </select>
          </div>
        }
      />

      <div className="mb-4 flex w-fit gap-1 rounded-[10px] border border-line bg-surface p-1 text-sm">
        {(['funnel', 'reports', 'trends'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-md px-3 py-1.5 ${tab === t ? 'bg-accent-bg text-accent' : 'text-dim hover:text-text'}`}>{t === 'funnel' ? 'Funnel' : t === 'reports' ? 'Reports' : 'Trends'}</button>
        ))}
      </div>

      {tab === 'trends' && <AdTrends brandId={brand.id} />}
      {tab === 'reports' && <AdReports brandId={brand.id} />}
      {tab === 'funnel' && (
        <>
      {/* Funnel spine */}
      <div className="mb-5 space-y-3 rounded-[10px] border border-line bg-surface p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-text">{brand.name} - {brand.categoryLabel} ({brand.aspTier} ASP, GMV #{brand.gmvRank})</span>
          <span className="flex items-center gap-2 text-mute">organic <span className="inline-block h-2 w-2 rounded-sm" style={{ background: 'var(--line-strong)' }} /> ads <span className="inline-block h-2 w-2 rounded-sm" style={{ background: 'var(--accent)' }} /> <span style={{ color: 'var(--auto)' }}>|</span> leader <span style={{ color: 'var(--mute)' }}>|</span> competitor</span>
        </div>
        {stages.map((s) => (
          <div key={s.label}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-dim">{s.label} <span className="text-mute">- {s.sub}</span></span>
              <span className="font-mono text-mute">{s.stage ? `${s.stage.totalU.toLocaleString('en-IN')} users` : '~ modelled'}</span>
            </div>
            <FunnelBar organicCount={s.stage?.organicU ?? 0} adsCount={s.stage?.adsU ?? 0} totalAwareness={totalAw} leaderAvg={s.a.leader} competitorAvg={s.a.competitor} isModelled={!s.stage} />
            {s.stage && (
              <div className="mt-0.5 flex justify-between font-mono text-[10px] text-mute">
                <span>{s.stage.organicU.toLocaleString('en-IN')} organic / {s.stage.adsU.toLocaleString('en-IN')} ads</span>
                <span>leaders {s.a.leader.toLocaleString('en-IN')} - competitors {s.a.competitor.toLocaleString('en-IN')}</span>
              </div>
            )}
          </div>
        ))}
        {isExt && <div className="rounded-md border border-review bg-review-bg px-3 py-2 text-[11px] text-review">Purchase happens off-platform for external advertisers - Awareness + Consideration are measured first-party; connect your D2C data to complete the funnel.</div>}
      </div>

      {/* Volume counters */}
      <div className="mb-5 grid grid-cols-4 gap-3">
        <Stat label="Views (home/search/browse)" value={m.impressions.toLocaleString('en-IN')} sub={`${Math.round((m.adsImpressions / m.impressions) * 100)}% ads`} />
        <Stat label="Product-page views" value={m.ppv.toLocaleString('en-IN')} sub={`${Math.round((m.adsPpv / m.ppv) * 100)}% ads`} />
        <Stat label="Gross units" value={m.grossUnits === undefined ? '~ modelled' : m.grossUnits.toLocaleString('en-IN')} accent={m.grossUnits === undefined ? 'text-review' : 'text-auto'} />
        <Stat label="Branded Search Index" value={brandedSearchIndex(m).toLocaleString('en-IN')} sub="queries + filters (absolute)" />
      </div>

      {/* AI opportunity strip - the Gap-to-Campaign hero */}
      <h3 className="mb-2 text-sm font-semibold text-text">Prioritized opportunities (n=1)</h3>
      <div className="space-y-2">
        {opps.map((o) => (
          <div key={o.id} className="flex items-start justify-between gap-3 rounded-[10px] border border-line bg-surface px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm text-text"><Tag tone={o.isPaidGap ? 'review' : 'pos'}>{o.stage}</Tag>{o.gapPts > 0 && <span className="text-dim">trails by {o.gapPts} pts ({o.isPaidGap ? 'paid' : 'organic'} gap)</span>}</div>
              <div className="mt-1 text-xs text-mute">{o.summary}</div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              {o.projectedLiftPaise > 0 && <div className="text-right"><div className="font-mono text-sm text-pos">+{formatINR(o.projectedLiftPaise, { compact: true })}</div><div className="text-[10px] text-projected">projected - {Math.round(o.confidence * 100)}%</div></div>}
              {o.projectedLiftPaise > 0 && <button onClick={() => launch(o)} className="rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white hover:opacity-90">Launch -&gt; review</button>}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 text-[11px] text-mute">Analytics are measured first-party; recommendations are projected. Launching a campaign rides the same review-first drawer as every Helm decision - on approve it writes back to Campaign Manager and the ledger records predicted-vs-actual.</div>
        </>
      )}
    </div>
  );
}
