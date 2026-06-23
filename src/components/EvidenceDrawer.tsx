import { X, ArrowRight } from 'lucide-react';
import { useStore } from '../store/useStore';
import { formatINR, formatIST } from '../lib/format';
import { TIER_LABEL } from '../lib/routeDecision';
import { ConfidenceBadge, MoneyDelta, ProvenanceTag, RoutingBadge, Tag } from './primitives';
import type { DecisionOption } from '../types';

export function EvidenceDrawer() {
  const openId = useStore((s) => s.openDecisionId);
  const decisions = useStore((s) => s.world.decisions);
  const close = useStore((s) => s.closeDrawer);
  const resolve = useStore((s) => s.resolveDecision);

  const d = decisions.find((x) => x.decisionId === openId) ?? null;
  if (!d) return null;

  const rec = d.options.find((o) => o.optionId === d.recommendedOptionId) ?? d.options[0]!;
  const resolved = d.status !== 'PENDING' && d.status !== 'ESCALATED';
  const isAuto = d.status === 'AUTO_EXECUTED';

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button className="flex-1 bg-black/50" aria-label="Close" onClick={close} />
      <aside
        className="flex h-full w-[460px] flex-col border-l-4 bg-surface shadow-2xl"
        style={{ borderLeftColor: tierColor(d.routingTier) }}
      >
        {/* header */}
        <div className="flex items-start justify-between border-b border-line px-5 py-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-mute">
              <span className="uppercase tracking-wide">{d.domainLabel}</span>
              <span>-</span>
              <span>{d.agentId} agent</span>
            </div>
            <h2 className="mt-1 text-[15px] font-semibold leading-snug text-text">{d.title}</h2>
          </div>
          <button onClick={close} className="rounded p-1 text-mute hover:bg-surface-2 hover:text-text">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {/* recommendation */}
          <div className="rounded-[10px] border border-line bg-surface-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wide text-mute">Recommendation</span>
              <RoutingBadge tier={d.routingTier} />
            </div>
            <p className="mt-2 text-sm text-text">{d.rationale}</p>
            <div className="mt-3 flex items-center gap-4">
              <div>
                <div className="text-[11px] text-mute">Landed-margin impact</div>
                <MoneyDelta paise={d.deltaPaise} className="text-base" />
              </div>
              <div>
                <div className="text-[11px] text-mute">Confidence</div>
                <ConfidenceBadge c={d.confidence} />
              </div>
            </div>
          </div>

          {/* evidence */}
          <Section title="Evidence">
            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[10px] border border-line bg-line">
              {d.evidence.map((e, i) => (
                <div key={i} className="flex items-center justify-between bg-surface px-3 py-2">
                  <span className="flex items-center gap-2 text-xs text-dim">
                    <ProvenanceTag p={e.provenance} /> {e.label}
                  </span>
                  <span className="font-mono text-xs text-text">{e.value}</span>
                </div>
              ))}
              {d.evidence.length === 0 && <div className="bg-surface px-3 py-2 text-xs text-mute">No evidence captured.</div>}
            </div>
          </Section>

          {/* ranked options */}
          {d.options.length > 1 && (
            <Section title="Ranked options">
              <div className="space-y-2">
                {d.options.slice(0, 3).map((o) => (
                  <OptionRow key={o.optionId} o={o} recommended={o.optionId === d.recommendedOptionId} />
                ))}
              </div>
            </Section>
          )}

          {/* landed margin breakdown */}
          <Section title="Landed margin - ties out to the paisa">
            <div className="overflow-hidden rounded-[10px] border border-line">
              {rec.landedMargin.lines.map((l, i) => (
                <div key={i} className="flex items-center justify-between border-b border-line bg-surface px-3 py-1.5 last:border-0">
                  <span className="flex items-center gap-2 text-xs text-dim">
                    <ProvenanceTag p={l.provenance} /> {l.label}
                  </span>
                  <span className={`font-mono text-xs ${l.valuePaise < 0 ? 'text-neg' : 'text-text'}`}>
                    {formatINR(l.valuePaise)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between bg-surface-2 px-3 py-2">
                <span className="text-xs font-semibold text-text">Net landed margin ({Math.round(rec.landedMargin.marginPct * 100)}%)</span>
                <span className="font-mono text-sm font-semibold text-text">{formatINR(rec.landedMargin.netPaise)}</span>
              </div>
            </div>
          </Section>

          {/* routing + history */}
          <Section title="Routing & governance">
            <div className="space-y-1.5 text-xs text-dim">
              <Row k="Routed to" v={TIER_LABEL[d.routingTier]} />
              <Row k="Write-back target" v={d.writeBackTarget} />
              <Row k="Policies applied" v={d.policyRefs.length ? d.policyRefs.join(', ') : 'none'} />
              {d.guardrails.length > 0 && <Row k="Guardrails" v={d.guardrails.join(', ')} />}
              <Row k="Raised" v={formatIST(d.createdAt)} />
              {d.resolvedAt && <Row k="Resolved" v={`${d.resolvedBy} - ${formatIST(d.resolvedAt)}`} />}
            </div>
          </Section>
        </div>

        {/* footer action grid */}
        <div className="border-t border-line px-5 py-3">
          {resolved ? (
            <div className="flex items-center justify-between rounded-[10px] border border-line bg-surface-2 px-4 py-3 text-sm">
              <span className="text-dim">
                {isAuto ? 'Auto-executed' : `${d.status.toLowerCase()} by ${d.resolvedBy ?? 'you'}`}
              </span>
              <Tag tone={d.writeBackStatus === 'written' ? 'pos' : 'mute'}>
                {d.writeBackStatus === 'written' ? 'written back' : 'view record'}
              </Tag>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => resolve(d.decisionId, 'DENIED')} className="rounded-[10px] border border-line py-2 text-sm text-dim hover:bg-surface-2">
                Deny
              </button>
              <button onClick={() => resolve(d.decisionId, 'OVERRIDDEN')} className="rounded-[10px] border border-line py-2 text-sm text-dim hover:bg-surface-2">
                Override
              </button>
              <button onClick={() => resolve(d.decisionId, 'APPROVED')} className="flex items-center justify-center gap-1 rounded-[10px] bg-accent py-2 text-sm font-medium text-white hover:opacity-90">
                Approve <ArrowRight size={15} />
              </button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <div className="mb-2 text-[11px] uppercase tracking-wide text-mute">{title}</div>
      {children}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-mute">{k}</span>
      <span className="text-dim">{v}</span>
    </div>
  );
}

function OptionRow({ o, recommended }: { o: DecisionOption; recommended: boolean }) {
  return (
    <div className={`rounded-[10px] border bg-surface px-3 py-2 ${recommended ? 'border-accent' : 'border-line'}`}>
      <div className="flex items-center justify-between">
        <span className="text-sm text-text">{o.label}</span>
        {recommended && <Tag tone="accent">RECO</Tag>}
      </div>
      <div className="mt-1 flex items-center gap-3 text-xs">
        <ConfidenceBadge c={o.confidence} />
        <MoneyDelta paise={o.deltaPaise} />
      </div>
    </div>
  );
}

function tierColor(tier: string): string {
  return tier === 'AUTO' ? 'var(--auto)' : tier === 'ONE_TAP' ? 'var(--onetap)' : tier === 'REVIEW' ? 'var(--review)' : 'var(--escalate)';
}
