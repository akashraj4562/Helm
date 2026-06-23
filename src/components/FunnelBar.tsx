// The one new visual primitive for AdAnalytics (REVIEW-ADANALYTICS P0-7), like <ReliabilityBar>.
// organic fill = --line-strong, ads = --accent; leader marker = --auto, competitor = --mute;
// a modelled (external-advertiser) stage renders as a CSS hatch with no precise fill.
export function FunnelBar({
  organicCount, adsCount, totalAwareness, leaderAvg, competitorAvg, isModelled,
}: {
  organicCount: number; adsCount: number; totalAwareness: number;
  leaderAvg: number; competitorAvg: number; isModelled: boolean;
}) {
  const pct = (n: number) => (totalAwareness > 0 ? Math.max(0, Math.min(100, (n / totalAwareness) * 100)) : 0);
  return (
    <div className="relative h-7 w-full overflow-hidden rounded-md bg-surface-2">
      {isModelled ? (
        <div className="absolute inset-y-0 left-0" style={{ width: `${pct(competitorAvg)}%`, background: 'repeating-linear-gradient(45deg, var(--line-strong), var(--line-strong) 5px, transparent 5px, transparent 10px)' }} />
      ) : (
        <>
          <div className="absolute inset-y-0 left-0" style={{ width: `${pct(organicCount)}%`, background: 'var(--line-strong)' }} />
          <div className="absolute inset-y-0" style={{ left: `${pct(organicCount)}%`, width: `${pct(adsCount)}%`, background: 'var(--accent)' }} />
        </>
      )}
      <div className="absolute inset-y-0 z-10 w-px" style={{ left: `${pct(leaderAvg)}%`, background: 'var(--auto)' }} title="leader avg" />
      <div className="absolute inset-y-0 z-10 w-px" style={{ left: `${pct(competitorAvg)}%`, background: 'var(--mute)' }} title="competitor avg" />
    </div>
  );
}
