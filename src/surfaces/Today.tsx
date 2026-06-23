import { useStore } from '../store/useStore';
import { iporFor, needYouDecisions, todayCounts } from '../lib/selectors';
import { formatINR } from '../lib/format';
import { DecisionCard } from '../components/DecisionCard';
import { PageHeader, Stat } from '../components/primitives';

const SHIPPED_STATES = ['DELIVERED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'HANDED_OVER'];

export function Today() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const open = useStore((s) => s.openDecision);

  const counts = todayCounts(world.decisions, sellerId);
  const ipor = iporFor(world.orders, sellerId);
  const needYou = needYouDecisions(world.decisions, sellerId);
  const orders = world.orders.filter((o) => o.sellerId === sellerId);
  const gmvOrders = orders.filter((o) => SHIPPED_STATES.includes(o.state));
  const gmv = gmvOrders.reduce((s, o) => s + o.sellingPricePaise * o.qty, 0);
  const units = gmvOrders.reduce((s, o) => s + o.qty, 0);
  const toDispatch = orders.filter((o) => ['CONFIRMED', 'PACKED', 'READY_TO_SHIP'].includes(o.state)).length;
  const clusters = [...new Set(world.decisions.filter((d) => d.sellerId === sellerId && d.clusterId).map((d) => d.clusterId))];

  return (
    <div>
      <PageHeader title="Today" sub="Your overnight business, triaged. The agents acted on what was safe; these are the calls that need you." />

      <div className="mb-5 rounded-[10px] border border-line bg-surface-2 px-5 py-4">
        <p className="text-[15px] text-text">
          <span className="font-mono font-semibold text-accent">{counts.total}</span> decisions overnight -{' '}
          <span className="font-mono font-semibold text-auto">{counts.auto}</span> auto-executed,{' '}
          <span className="font-mono font-semibold text-onetap">{counts.oneTap}</span> grouped into {counts.clusters} patterns,{' '}
          <span className="font-mono font-semibold text-review">{counts.needYou}</span> need you.
        </p>
      </div>

      <div className="mb-6 grid grid-cols-4 gap-3">
        <Stat label="GMV (trailing)" value={formatINR(gmv, { compact: true })} sub={`${units} units`} />
        <Stat label="IPOR - North-Star" value={`${ipor.iporPct}%`} sub="perfect-order - promise integrity" accent={ipor.iporPct >= 95 ? 'text-auto' : 'text-review'} />
        <Stat label="To dispatch" value={String(toDispatch)} sub="orders awaiting" accent="text-review" />
        <Stat label="Auto-executed" value={String(counts.auto)} sub="written back overnight" accent="text-auto" />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-text">Need you ({needYou.length})</h2>
      <div className="mb-6 grid grid-cols-2 gap-3">
        {needYou.map((d) => (
          <DecisionCard key={d.decisionId} d={d} onClick={() => open(d.decisionId)} />
        ))}
      </div>

      <h2 className="mb-2 text-sm font-semibold text-text">Grouped for one tap ({counts.oneTap})</h2>
      <div className="grid grid-cols-4 gap-3">
        {clusters.map((c) => {
          const items = world.decisions.filter((d) => d.sellerId === sellerId && d.clusterId === c);
          return (
            <button
              key={c}
              onClick={() => items[0] && open(items[0].decisionId)}
              className="rounded-[10px] border border-line bg-surface px-4 py-3 text-left hover:border-line-strong"
            >
              <div className="text-xs uppercase tracking-wide text-mute">{items[0]?.domainLabel}</div>
              <div className="mt-1 font-mono text-lg font-semibold text-onetap">{items.length}</div>
              <div className="text-xs text-dim">similar - tap to resolve</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
