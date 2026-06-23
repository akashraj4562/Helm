import { Download } from 'lucide-react';
import { brandWorld } from '../../lib/brandSeed';
import { benchmark, cohortFor } from '../../lib/cohorts';
import { ppvToAtcPct, sovPct } from '../../lib/adFunnel';
import { formatINR } from '../../lib/format';
import { Tag } from '../../components/primitives';
import type { BrandMetrics } from '../../types';

// One report template reused across every report (REVIEW-ADANALYTICS P0-7 / UX). Optional cohort
// benchmark row (brand vs leaders vs competitors) and a working CSV Download Center export.
function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url; a.download = `${name.replace(/\s+/g, '-').toLowerCase()}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function ReportCard({ title, sub, bench, csv, children }: { title: string; sub?: string; bench?: { brand: number; leaderAvg: number; competitorAvg: number; unit?: string }; csv: (string | number)[][]; children?: React.ReactNode }) {
  return (
    <div className="rounded-[10px] border border-line bg-surface p-4">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div><div className="text-sm font-medium text-text">{title}</div>{sub && <div className="text-[11px] text-mute">{sub}</div>}</div>
        <button onClick={() => downloadCsv(title, csv)} className="flex shrink-0 items-center gap-1 rounded-md border border-line bg-surface-2 px-2 py-1 text-[11px] text-dim hover:border-line-strong"><Download size={11} /> CSV</button>
      </div>
      {bench && <BenchRow {...bench} />}
      {children}
    </div>
  );
}

function BenchRow({ brand, leaderAvg, competitorAvg, unit = '%' }: { brand: number; leaderAvg: number; competitorAvg: number; unit?: string }) {
  const max = Math.max(brand, leaderAvg, competitorAvg, 1);
  const gap = Math.round((leaderAvg - brand) * 10) / 10;
  const bar = (v: number, color: string, label: string) => (
    <div className="flex items-center gap-2">
      <span className="w-20 shrink-0 text-[11px] text-mute">{label}</span>
      <div className="h-3 flex-1 overflow-hidden rounded-sm bg-surface-2"><div className="h-full rounded-sm" style={{ width: `${(v / max) * 100}%`, background: color }} /></div>
      <span className="w-12 shrink-0 text-right font-mono text-[11px] text-dim">{v}{unit}</span>
    </div>
  );
  return (
    <div className="mb-2 space-y-1 rounded-md border border-line bg-surface-2 p-2">
      {bar(brand, 'var(--accent)', 'This brand')}
      {bar(leaderAvg, 'var(--auto)', 'Leaders')}
      {bar(competitorAvg, 'var(--mute)', 'Competitors')}
      {gap > 0 && <div className="pt-0.5 text-[10px] text-review">Trails leaders by {gap}{unit} - the addressable gap.</div>}
    </div>
  );
}

function ShareBars({ rows, valueKey, labelKey }: { rows: Record<string, string | number>[]; valueKey: string; labelKey: string }) {
  const max = Math.max(...rows.map((r) => Number(r[valueKey])), 1);
  return (
    <div className="space-y-1.5">
      {rows.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-36 shrink-0 truncate text-xs text-dim">{r[labelKey]}</span>
          <div className="h-3 flex-1 overflow-hidden rounded-sm bg-surface-2"><div className="h-full rounded-sm bg-accent" style={{ width: `${(Number(r[valueKey]) / max) * 100}%` }} /></div>
          <span className="w-10 shrink-0 text-right font-mono text-[11px] text-mute">{r[valueKey]}%</span>
        </div>
      ))}
    </div>
  );
}

export function AdReports({ brandId }: { brandId: string }) {
  const bw = brandWorld();
  const brand = bw.brands.find((b) => b.id === brandId)!;
  const m = bw.metrics[brand.id]!;
  const isExt = brand.visibility === 'external';
  const onPlat = bw.brands.filter((b) => b.visibility === 'on_platform');
  const cohort = cohortFor(onPlat, brand.id);

  const catTotal = (sel: (mm: BrandMetrics) => number) => onPlat.reduce((a, b) => a + sel(bw.metrics[b.id]!), 0);
  const sovRow = (sel: (mm: BrandMetrics) => number) => {
    const total = catTotal(sel);
    return {
      brand: sovPct(sel(m), total),
      leaderAvg: benchmark(cohort.leaders, (b) => sovPct(sel(bw.metrics[b.id]!), total)),
      competitorAvg: benchmark(cohort.competitors, (b) => sovPct(sel(bw.metrics[b.id]!), total)),
    };
  };
  const discovery = sovRow((mm) => mm.impressions);
  const sovPpv = sovRow((mm) => mm.ppv);
  const engaged = sovRow((mm) => mm.engagedPpv);

  return (
    <div className="space-y-6">
      <Stage label="Awareness">
        <ReportCard title="Discovery Share of Voice" sub="% of category views (home + search + browse) the brand captures" bench={discovery} csv={[['Cohort', 'SOV%'], ['Brand', discovery.brand], ['Leaders', discovery.leaderAvg], ['Competitors', discovery.competitorAvg]]} />
        <ReportCard title="Search SOV - organic vs ads" sub="independent denominators (they do not sum to 100%)" csv={[['Type', 'SOV%'], ['Organic', sovPct(m.organicSearchImpr, catTotal((mm) => mm.organicSearchImpr))], ['Ads', sovPct(m.paidSearchImpr, catTotal((mm) => mm.paidSearchImpr))]]}>
          <div className="flex gap-6 text-sm"><span className="text-dim">Organic SOV <span className="ml-1 font-mono text-text">{sovPct(m.organicSearchImpr, catTotal((mm) => mm.organicSearchImpr))}%</span></span><span className="text-dim">Ads SOV <span className="ml-1 font-mono text-accent">{sovPct(m.paidSearchImpr, catTotal((mm) => mm.paidSearchImpr))}%</span></span></div>
        </ReportCard>
      </Stage>

      <Stage label="Consideration">
        <ReportCard title="SOV in Product-Page Views" sub="% of category PPV vs the brand" bench={sovPpv} csv={[['Cohort', 'SOV%'], ['Brand', sovPpv.brand], ['Leaders', sovPpv.leaderAvg], ['Competitors', sovPpv.competitorAvg]]} />
        <ReportCard title="Engaged-PPV SOV" sub="high-signal views: serviceability checks, ratings scroll, ATC" bench={engaged} csv={[['Cohort', 'SOV%'], ['Brand', engaged.brand], ['Leaders', engaged.leaderAvg], ['Competitors', engaged.competitorAvg]]}>
          <div className="rounded-md border border-accent bg-accent-bg px-3 py-2 text-[11px] text-accent">Actionable: add a size/serviceability widget and surface ratings above the fold - leaders convert engaged-PPV ~{Math.round(engaged.leaderAvg - engaged.brand)}pts higher.</div>
        </ReportCard>
        <ReportCard title="Search Term Report" sub="top keywords across Generic / Own / Competitor by volume" csv={[['Keyword', 'Kind', 'Volume', 'Organic SOV%', 'Ads SOV%', 'CTR%', 'CPC'], ...bw.searchTerms.map((t) => [t.keyword, t.kind, t.volume, t.organicSovPct, t.adsSovPct, t.adsCtrPct, t.adsCpcPaise / 100])]}>
          <div className="overflow-hidden rounded-md border border-line">
            <div className="grid grid-cols-[1.6fr_0.8fr_0.7fr_0.7fr_0.7fr_0.6fr_0.6fr] gap-1 border-b border-line bg-surface-2 px-2 py-1 text-[10px] uppercase tracking-wide text-mute"><span>Keyword</span><span>Kind</span><span>Vol</span><span>Org SOV</span><span>Ads SOV</span><span>CTR</span><span>CPC</span></div>
            {bw.searchTerms.map((t) => (
              <div key={t.keyword} className="grid grid-cols-[1.6fr_0.8fr_0.7fr_0.7fr_0.7fr_0.6fr_0.6fr] gap-1 border-b border-line px-2 py-1 text-[11px] last:border-0">
                <span className="truncate text-dim">{t.keyword}</span><span><Tag tone={t.kind === 'own' ? 'pos' : t.kind === 'competitor' ? 'neg' : 'mute'}>{t.kind}</Tag></span>
                <span className="font-mono text-mute">{(t.volume / 1000).toFixed(1)}k</span><span className="font-mono text-mute">{t.organicSovPct}%</span><span className="font-mono text-accent">{t.adsSovPct}%</span><span className="font-mono text-mute">{t.adsCtrPct}%</span><span className="font-mono text-mute">{formatINR(t.adsCpcPaise, { compact: true })}</span>
              </div>
            ))}
          </div>
        </ReportCard>
        <ReportCard title="Alternate Purchase Report" sub="what the audience bought after viewing this brand (where it lost them)" csv={[['Brand', 'Share%'], ...bw.altPurchases.map((r) => [r.brandName, r.sharePct])]}>
          <ShareBars rows={bw.altPurchases as unknown as Record<string, string | number>[]} valueKey="sharePct" labelKey="brandName" />
        </ReportCard>
        <ReportCard title="Conversion Funnel" sub="product-page view -> add-to-cart" csv={[['Metric', 'Value'], ['PPV', m.ppv], ['Engaged PPV', m.engagedPpv], ['PPV->ATC %', ppvToAtcPct(m)]]}>
          <div className="flex items-center gap-3 text-sm"><span className="text-dim">PPV <span className="font-mono text-text">{m.ppv.toLocaleString('en-IN')}</span></span><span className="text-mute">-&gt;</span><span className="text-dim">ATC rate <span className="font-mono text-auto">{ppvToAtcPct(m)}%</span></span></div>
        </ReportCard>
      </Stage>

      <Stage label="Purchase">
        {isExt ? (
          <div className="rounded-[10px] border border-review bg-review-bg px-4 py-6 text-center text-xs text-review">Purchase reports are unavailable for external advertisers - conversion happens off-platform. Connect your D2C data to populate Sales, Complementary Purchase, and Top Seller.</div>
        ) : (
          <>
            <ReportCard title="Sales Report" sub="revenue and gross units for the brand" csv={[['Metric', 'Value'], ['Revenue', (m.revenuePaise ?? 0) / 100], ['Gross units', m.grossUnits ?? 0]]}>
              <div className="flex gap-6 text-sm"><span className="text-dim">Revenue <span className="ml-1 font-mono text-text">{formatINR(m.revenuePaise ?? 0, { compact: true })}</span></span><span className="text-dim">Gross units <span className="ml-1 font-mono text-text">{(m.grossUnits ?? 0).toLocaleString('en-IN')}</span></span></div>
            </ReportCard>
            <ReportCard title="Complementary Purchase Report" sub="bought alongside this brand, across all categories" csv={[['Product', 'Category', 'Share%'], ...bw.complementary.map((r) => [r.product, r.category, r.sharePct])]}>
              <ShareBars rows={bw.complementary as unknown as Record<string, string | number>[]} valueKey="sharePct" labelKey="product" />
            </ReportCard>
            <ReportCard title="Top Seller Report" sub="% split of the brand's sellers by units contribution" csv={[['Seller', 'Units%'], ...bw.topSellers.map((r) => [r.sellerName, r.unitsPct])]}>
              <ShareBars rows={bw.topSellers as unknown as Record<string, string | number>[]} valueKey="unitsPct" labelKey="sellerName" />
            </ReportCard>
          </>
        )}
      </Stage>
    </div>
  );
}

function Stage({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-text">{label}</h3>
      <div className="grid grid-cols-2 gap-3">{children}</div>
    </div>
  );
}
