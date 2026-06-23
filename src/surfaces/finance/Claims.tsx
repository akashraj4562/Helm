import { useState } from 'react';
import { Video } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { buildDecision } from '../../lib/buildDecision';
import { computeLandedMargin } from '../../lib/landedMargin';
import { returnIntegrity } from '../../lib/integrity';
import { formatINR, formatIST } from '../../lib/format';
import { DEMO_NOW } from '../../lib/util';
import { PageHeader, Tag } from '../../components/primitives';
import type { Provenance, SellerReturn } from '../../types';

const CAP = 200000; // Rs 2,000 auto-file cap
const meas = (): Provenance => ({ basis: 'measured', source: 'vms', asOf: DEMO_NOW });
const proj = (c: number): Provenance => ({ basis: 'projected', confidence: c, source: 'claims', asOf: DEMO_NOW });

export function Claims() {
  const [filed, setFiled] = useState<Set<string>>(new Set());
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const addDecision = useStore((s) => s.addDecision);
  const addClaim = useStore((s) => s.addClaim);
  const openDecision = useStore((s) => s.openDecision);

  const claims = world.claims.filter((c) => c.sellerId === sellerId);
  const eligible = world.returns.filter((r) => r.sellerId === sellerId && r.qc === 'damaged' && !filed.has(r.returnId));
  const integ = world.returns.filter((r) => r.sellerId === sellerId).map((r) => ({ r, v: returnIntegrity(r, world.orders.find((o) => o.orderId === r.orderId)) }));

  const lmFor = (ret: SellerReturn) => {
    const o = world.orders.find((x) => x.orderId === ret.orderId);
    return computeLandedMargin({ category: o?.category ?? 'home', sellingPricePaise: o?.sellingPricePaise ?? 50000, qty: o?.qty ?? 1, weightGrams: o?.weightGrams ?? 500, zone: o?.zone ?? 'ZONAL', returnPropensity: 0.1 });
  };
  function autoProcessRobd(ret: SellerReturn) {
    const v = returnIntegrity(ret, world.orders.find((o) => o.orderId === ret.orderId));
    const d = buildDecision({
      sellerId, agentId: 'returns', domainLabel: 'Returns & Claims',
      title: `Auto-processed clean ROBD ${ret.returnId} - refund + restock`,
      rationale: 'Open-box delivery clean; flyer, packing video and hub scan all consistent. Small and reversible - auto-executed.',
      evidence: v.events.map((e) => ({ label: `${e.stage} - ${e.signal}`, value: e.result, provenance: e.ok ? meas() : proj(0.8) })),
      options: [{ optionId: 'opt-a', label: 'Refund + restock', confidence: 0.98, landedMargin: lmFor(ret), deltaPaise: 0, reversible: true, lowValue: true, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Returns / Claims',
    });
    addDecision(d);
  }
  function routeFraud(ret: SellerReturn) {
    const v = returnIntegrity(ret, world.orders.find((o) => o.orderId === ret.orderId));
    const d = buildDecision({
      sellerId, agentId: 'returns', domainLabel: 'Returns & Claims',
      title: `Suspected-fraud return ${ret.returnId} (${ret.robd})`,
      rationale: 'Open-box delivery flagged a mismatch / empty-box against the integrity chain. Routes to you before any refund.',
      evidence: v.events.map((e) => ({ label: `${e.stage} - ${e.signal}`, value: e.result, provenance: e.ok ? meas() : proj(0.8) })),
      options: [{ optionId: 'opt-a', label: 'Deny refund + open fraud case', confidence: 0.8, landedMargin: lmFor(ret), deltaPaise: ret.amountPaise, reversible: false, lowValue: false, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Returns / Claims', guardrails: ['policy_violating'],
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  function autoFile(ret: SellerReturn) {
    const order = world.orders.find((o) => o.orderId === ret.orderId);
    const lm = computeLandedMargin({
      category: order?.category ?? 'home', sellingPricePaise: ret.amountPaise, qty: 1,
      weightGrams: order?.weightGrams ?? 500, zone: order?.zone ?? 'ZONAL', returnPropensity: 0.1,
    });
    const underCap = ret.amountPaise < CAP;
    const conf = underCap ? 0.97 : 0.84;
    const claimId = `CLM-${Math.floor(1000 + Math.random() * 8999)}`;
    const d = buildDecision({
      sellerId, agentId: 'returns', domainLabel: 'Returns & Claims',
      title: underCap ? `Auto-filed SPF claim ${claimId} - ${formatINR(ret.amountPaise)}` : `File SPF claim ${formatINR(ret.amountPaise)} (above cap)`,
      rationale: underCap
        ? 'Damaged return under the Rs 2,000 cap with complete evidence and packing video - auto-filed within the claim window.'
        : 'Damaged return above the auto-file cap. Evidence is complete, but it needs your nod before filing.',
      evidence: [
        { label: 'Packing video', value: 'present (VMS)', provenance: meas() },
        { label: 'Damage photos', value: 'attached', provenance: meas() },
        { label: 'Claim window', value: 'within window', provenance: meas() },
        { label: 'Reimbursement', value: formatINR(ret.amountPaise), provenance: proj(conf) },
      ],
      options: [{ optionId: 'opt-a', label: `File SPF claim ${formatINR(ret.amountPaise)}`, confidence: conf, landedMargin: lm, deltaPaise: ret.amountPaise, reversible: true, lowValue: underCap, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Claims', guardrails: underCap ? [] : ['above_cap'], sku: ret.sku,
    });
    addDecision(d);
    setFiled((f) => new Set(f).add(ret.returnId));
    if (underCap) {
      addClaim({ claimId, sellerId, orderId: ret.orderId, sku: ret.sku, type: 'damaged', amountPaise: ret.amountPaise, status: 'under_review', hasPackingVideo: true, filedAt: DEMO_NOW });
    } else {
      openDecision(d.decisionId);
    }
  }

  return (
    <div>
      <PageHeader title="M10 - Claims (Seller Protection) & Disputes" sub="File a protection claim with evidence and a packing video, inside the claim window. Under the Rs 2,000 cap the Returns agent auto-files; above it, you approve." right={<Tag tone="accent">Returns</Tag>} />

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Damaged returns - SPF eligible ({eligible.length})</h2>
          <div className="space-y-2">
            {eligible.length === 0 && <div className="rounded-[10px] border border-line bg-surface px-4 py-6 text-center text-xs text-mute">Nothing eligible right now.</div>}
            {eligible.slice(0, 6).map((r) => {
              const underCap = r.amountPaise < CAP;
              return (
                <div key={r.returnId} className="flex items-center justify-between gap-3 rounded-[10px] border border-line bg-surface px-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm text-dim">{r.sku} - {r.reason}</div>
                    <div className="flex items-center gap-2 font-mono text-[11px] text-mute"><Video size={11} className="text-projected" /> packing video - {formatINR(r.amountPaise)}</div>
                  </div>
                  <button onClick={() => autoFile(r)} className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium text-white hover:opacity-90 ${underCap ? 'bg-auto' : 'bg-accent'}`}>
                    {underCap ? 'Auto-file SPF' : 'File -> review'}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="mt-2 text-[11px] text-mute">Under cap + packing video + within window -&gt; auto-files at 97%. Above cap routes to review.</div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Claims ({claims.length})</h2>
          <div className="overflow-hidden rounded-[10px] border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-mute">
                <tr><th className="px-3 py-2 font-medium">Claim ID</th><th className="px-3 py-2 font-medium">Amount</th><th className="px-3 py-2 font-medium">Video</th><th className="px-3 py-2 font-medium">Status</th></tr>
              </thead>
              <tbody className="bg-surface">
                {claims.slice(0, 9).map((c) => (
                  <tr key={c.claimId} className="border-t border-line">
                    <td className="px-3 py-2 font-mono text-xs text-dim">{c.claimId}</td>
                    <td className="px-3 py-2 font-mono text-xs text-dim">{formatINR(c.amountPaise)}</td>
                    <td className="px-3 py-2 text-xs text-mute">{c.hasPackingVideo ? 'yes' : 'no'}</td>
                    <td className="px-3 py-2"><Tag tone={c.status === 'accepted' ? 'pos' : c.status === 'rejected' ? 'neg' : 'review'}>{c.status.replaceAll('_', ' ')}</Tag></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 text-[11px] text-mute">Rejected claims get an AI-drafted appeal within the allowed window. Filed just now: {formatIST(DEMO_NOW)}.</div>
        </div>
      </div>

      <h2 className="mb-2 mt-6 text-sm font-semibold text-text">Returns integrity - fused verdict ({integ.length})</h2>
      <div className="space-y-2">
        {integ.slice(0, 6).map(({ r, v }) => (
          <div key={r.returnId} className="rounded-[10px] border border-line bg-surface px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm text-dim">{r.returnId} <span className="text-mute">{r.sku}</span></span>
              <span className="flex items-center gap-2">
                <Tag tone={v.verdict === 'clean' ? 'pos' : v.verdict === 'fraud' ? 'neg' : 'review'}>{v.verdict}</Tag>
                {v.verdict === 'clean'
                  ? <button onClick={() => autoProcessRobd(r)} className="rounded-md bg-auto px-2.5 py-1 text-xs font-medium text-white hover:opacity-90">Auto-process</button>
                  : <button onClick={() => routeFraud(r)} className={`rounded-md px-2.5 py-1 text-xs font-medium text-white hover:opacity-90 ${v.verdict === 'fraud' ? 'bg-escalate' : 'bg-review'}`}>{v.verdict === 'fraud' ? 'Route to fraud' : 'Review'}</button>}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {v.events.map((e, i) => (<span key={i} className={`rounded border px-1.5 py-0.5 text-[10px] ${e.ok ? 'border-auto text-auto' : 'border-escalate text-escalate'}`}>{e.signal}: {e.result}</span>))}
            </div>
          </div>
        ))}
        {integ.length === 0 && <div className="text-xs text-mute">No returns to verify.</div>}
      </div>
    </div>
  );
}
