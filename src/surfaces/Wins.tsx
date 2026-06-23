import { useStore } from '../store/useStore';
import { ledgerStats } from '../lib/ledger';
import { formatINR } from '../lib/format';
import { PageHeader, Stat } from '../components/primitives';

export function Wins() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const ledger = world.ledger.filter((l) => l.sellerId === sellerId).slice().sort((a, b) => b.actualPaise - a.actualPaise);
  const stats = ledgerStats(ledger);

  return (
    <div>
      <PageHeader title="Wins" sub="Value the system recovered or protected for this store, each verified in the ledger against what it predicted." />
      <div className="mb-6 grid grid-cols-3 gap-3">
        <Stat label="Total recovered / protected" value={formatINR(stats.recoveredPaise, { compact: true })} accent="text-pos" />
        <Stat label="Verified decisions" value={String(stats.count)} />
        <Stat label="Avg precision" value={`${stats.precisionPct}%`} accent="text-auto" />
      </div>
      <div className="space-y-2">
        {ledger.slice(0, 8).map((l) => (
          <div key={l.ledgerEntryId} className="flex items-center justify-between rounded-[10px] border border-line bg-surface px-4 py-3">
            <div>
              <div className="text-sm text-text">{l.metric}</div>
              <div className="text-[11px] uppercase tracking-wide text-mute">{l.agentId} agent - predicted {formatINR(l.predictedPaise, { compact: true })}</div>
            </div>
            <div className="text-right">
              <div className="font-mono text-sm text-pos">{formatINR(l.actualPaise, { compact: true })}</div>
              <div className="font-mono text-[11px] text-auto">{l.precisionPct}% precision</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
