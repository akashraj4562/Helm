import { useParams } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { moduleById } from '../lib/modules';
import { formatINR, formatIST } from '../lib/format';
import { ConfidenceBadge, MoneyDelta, PageHeader, RoutingBadge, Tag } from '../components/primitives';
import type { Order, Sku } from '../types';

export function ModuleSurface() {
  const { id } = useParams();
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const open = useStore((s) => s.openDecision);
  const mod = id ? moduleById(id) : undefined;

  if (!mod) return <div className="text-sm text-mute">Module not found.</div>;

  const relatedDecisions = world.decisions.filter((d) => d.sellerId === sellerId && mod.agent && d.agentId === mod.agent).slice(0, 6);

  return (
    <div>
      <PageHeader
        title={`${mod.code} - ${mod.title}`}
        sub={mod.blurb}
        right={<Tag tone="accent">{mod.group}</Tag>}
      />

      <DataSlice kind={mod.data} sellerId={sellerId} />

      {mod.agent && (
        <div className="mt-6">
          <h2 className="mb-2 text-sm font-semibold text-text">
            {mod.agent} agent - decisions on this surface
          </h2>
          {relatedDecisions.length === 0 ? (
            <div className="rounded-[10px] border border-line bg-surface px-4 py-3 text-xs text-mute">No open decisions for this seller.</div>
          ) : (
            <div className="space-y-2">
              {relatedDecisions.map((d) => (
                <button key={d.decisionId} onClick={() => open(d.decisionId)} className="flex w-full items-center justify-between gap-3 rounded-[10px] border border-line bg-surface px-4 py-2.5 text-left hover:border-line-strong">
                  <span className="truncate text-sm text-dim">{d.title}</span>
                  <span className="flex shrink-0 items-center gap-3">
                    <ConfidenceBadge c={d.confidence} />
                    <MoneyDelta paise={d.deltaPaise} />
                    <RoutingBadge tier={d.routingTier} />
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function DataSlice({ kind, sellerId }: { kind: string; sellerId: string }) {
  const world = useStore((s) => s.world);
  if (kind === 'orders') {
    const rows = world.orders.filter((o) => o.sellerId === sellerId).slice(0, 12);
    return (
      <Table head={['Order', 'Item', 'Buyer', 'Qty', 'Value', 'State']}>
        {rows.map((o: Order) => (
          <tr key={o.orderId} className="border-t border-line">
            <Td mono>{o.orderId}</Td>
            <Td>{o.title}</Td>
            <Td>{o.buyerMasked}</Td>
            <Td mono>{o.qty}</Td>
            <Td mono>{formatINR(o.sellingPricePaise * o.qty)}</Td>
            <Td><span className="text-xs text-dim">{o.state.replaceAll('_', ' ').toLowerCase()}</span></Td>
          </tr>
        ))}
      </Table>
    );
  }
  if (kind === 'skus') {
    const rows = world.skus.filter((s) => s.sellerId === sellerId).slice(0, 12);
    return (
      <Table head={['SKU', 'Title', 'Category', 'Price', 'Stock', 'Quality', 'Status']}>
        {rows.map((s: Sku) => (
          <tr key={s.sku} className="border-t border-line">
            <Td mono>{s.sku}</Td>
            <Td>{s.title}</Td>
            <Td>{s.category}</Td>
            <Td mono>{formatINR(s.pricePaise)}</Td>
            <Td mono>{s.stock}</Td>
            <Td mono>{s.qualityScore}</Td>
            <Td><span className="text-xs text-dim">{s.status.replaceAll('_', ' ')}</span></Td>
          </tr>
        ))}
      </Table>
    );
  }
  if (kind === 'returns') {
    const rows = world.returns.filter((r) => r.sellerId === sellerId);
    return (
      <Table head={['Return', 'Order', 'QC', 'Reason', 'Amount', 'Stage']}>
        {rows.map((r) => (
          <tr key={r.returnId} className="border-t border-line">
            <Td mono>{r.returnId}</Td>
            <Td mono>{r.orderId}</Td>
            <Td>{r.qc.replaceAll('_', ' ')}</Td>
            <Td>{r.reason}</Td>
            <Td mono>{formatINR(r.amountPaise)}</Td>
            <Td>{r.stage}</Td>
          </tr>
        ))}
      </Table>
    );
  }
  if (kind === 'claims') {
    const rows = world.claims.filter((c) => c.sellerId === sellerId);
    return (
      <Table head={['Claim ID', 'Order', 'Type', 'Amount', 'Packing video', 'Status']}>
        {rows.map((c) => (
          <tr key={c.claimId} className="border-t border-line">
            <Td mono>{c.claimId}</Td>
            <Td mono>{c.orderId}</Td>
            <Td>{c.type.replaceAll('_', ' ')}</Td>
            <Td mono>{formatINR(c.amountPaise)}</Td>
            <Td>{c.hasPackingVideo ? 'yes' : 'no'}</Td>
            <Td><span className="text-xs text-dim">{c.status.replaceAll('_', ' ')}</span></Td>
          </tr>
        ))}
      </Table>
    );
  }
  if (kind === 'settlements') {
    const rows = world.settlements.filter((s) => s.sellerId === sellerId);
    return (
      <div className="space-y-3">
        {rows.map((s) => (
          <div key={s.cycleId} className="rounded-[10px] border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm text-text">{s.cycleId}</span>
              <Tag tone={s.status === 'paid' ? 'pos' : s.status === 'on_hold' ? 'neg' : 'mute'}>{s.status.replaceAll('_', ' ')}</Tag>
            </div>
            <div className="mt-2 flex items-center gap-6 text-xs">
              <span className="text-mute">Gross <span className="ml-1 font-mono text-dim">{formatINR(s.grossPaise)}</span></span>
              <span className="text-mute">Fees <span className="ml-1 font-mono text-neg">-{formatINR(s.feesPaise)}</span></span>
              <span className="text-mute">Net <span className="ml-1 font-mono text-text">{formatINR(s.netPaise)}</span></span>
              {s.utr && <span className="text-mute">UTR <span className="ml-1 font-mono text-dim">{s.utr}</span></span>}
            </div>
            <div className="mt-1 text-[11px] text-mute">{s.orderCount} orders - gross minus fees ties to net, to the paisa - {formatIST(s.periodEnd)}</div>
            {s.holdReason && <div className="mt-1 text-[11px] text-escalate">{s.holdReason}</div>}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="rounded-[10px] border border-line bg-surface px-4 py-6 text-center text-sm text-mute">
      Seeded, navigable surface. Deepened in its build chunk - the agent decisions below are live.
    </div>
  );
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-[10px] border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-mute">
          <tr>{head.map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="bg-surface">{children}</tbody>
      </table>
    </div>
  );
}

function Td({ children, mono }: { children: React.ReactNode; mono?: boolean }) {
  return <td className={`px-3 py-2 text-dim ${mono ? 'font-mono text-xs' : ''}`}>{children}</td>;
}
