import { Star, MessageSquare } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { buildDecision } from '../../lib/buildDecision';
import { computeLandedMargin } from '../../lib/landedMargin';
import { DEMO_NOW } from '../../lib/util';
import { PageHeader, Tag } from '../../components/primitives';
import type { Provenance } from '../../types';

const meas = (): Provenance => ({ basis: 'measured', source: 'reviews', asOf: DEMO_NOW });
const proj = (c: number): Provenance => ({ basis: 'projected', confidence: c, source: 'voc', asOf: DEMO_NOW });

const REVIEWS = [
  { sku: 'Cotton Kurta Set', rating: 1, text: 'Colour faded after one wash. Disappointed.', theme: 'colour fastness', critical: true },
  { sku: 'Bluetooth Speaker', rating: 4, text: 'Good sound, slightly low bass.', theme: 'bass', critical: false },
  { sku: 'Cotton Kurta Set', rating: 2, text: 'Colour ran in the wash.', theme: 'colour fastness', critical: true },
];
const QA = [
  { sku: 'Yoga Mat 6mm', q: 'Is it non-slip on tiles?' },
  { sku: 'Vitamin C Serum', q: 'Is this suitable for oily skin?' },
];

export function Reviews() {
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const addDecision = useStore((s) => s.addDecision);
  const openDecision = useStore((s) => s.openDecision);
  const anySku = world.skus.find((s) => s.sellerId === sellerId)!;
  const lm = computeLandedMargin({ category: anySku.category, sellingPricePaise: anySku.pricePaise, qty: 1, weightGrams: anySku.weightGrams, zone: anySku.zone, returnPropensity: anySku.returnPropensity });

  function respond(sku: string, theme: string) {
    const d = buildDecision({
      sellerId, agentId: 'voc', domainLabel: 'Voice-of-Customer',
      title: `Respond to a critical review on ${sku}`,
      rationale: 'A 1-2 star review needs a considered, policy-compliant response rather than a templated answer, so it routes to you.',
      evidence: [{ label: 'Rating', value: '1-2 stars', provenance: meas() }, { label: 'Theme', value: theme, provenance: meas() }],
      options: [{ optionId: 'opt-a', label: 'Send drafted response', confidence: 0.72, landedMargin: lm, deltaPaise: 0, reversible: true, lowValue: true, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Reviews / Q&A',
    });
    addDecision(d);
    openDecision(d.decisionId);
  }
  function defectSignal(theme: string) {
    const d = buildDecision({
      sellerId, agentId: 'listing', domainLabel: 'Catalog / Listings',
      title: `Catalog fix from defect signal: "${theme}"`,
      rationale: 'Return-text and review-text cluster into a defect signal. The fix is a catalog correction (update the care label and description), closing the loop.',
      evidence: [{ label: 'Signal source', value: 'reviews + returns', provenance: meas() }, { label: 'Cluster size', value: '6 mentions / 14 days', provenance: meas() }, { label: 'Return-rate impact', value: '-2.1pp projected', provenance: proj(0.81) }],
      options: [{ optionId: 'opt-a', label: 'Update care label + description', confidence: 0.86, landedMargin: lm, deltaPaise: 0, reversible: true, lowValue: true, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Catalog / Listings',
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  return (
    <div>
      <PageHeader title="M24 - Ratings, Reviews & Q&A" sub="Respond to reviews, flag fake ones, and manage product Q&A. Recurring complaints cluster into a defect signal that drives a catalog fix." right={<Tag tone="accent">Voice-of-Customer</Tag>} />

      <div className="mb-5 grid grid-cols-3 gap-3">
        <div className="rounded-[10px] border border-line bg-surface px-4 py-3">
          <div className="flex items-center gap-2"><span className="font-mono text-2xl font-semibold text-text">4.2</span><Star size={16} className="text-review" fill="var(--review)" /></div>
          <div className="text-[11px] text-mute">1,284 ratings</div>
        </div>
        <div className="col-span-2 rounded-[10px] border border-line bg-surface px-4 py-3">
          <div className="space-y-1">
            {[[5, 62], [4, 21], [3, 8], [2, 5], [1, 4]].map(([star, pct]) => (
              <div key={star} className="flex items-center gap-2 text-[11px]">
                <span className="w-3 text-mute">{star}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full bg-review" style={{ width: `${pct}%` }} /></span>
                <span className="w-7 text-right font-mono text-mute">{pct}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Reviews</h2>
          <div className="space-y-2">
            {REVIEWS.map((r, i) => (
              <div key={i} className="rounded-[10px] border border-line bg-surface px-4 py-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-dim">{r.sku}</span>
                  <span className="flex items-center gap-1">{Array.from({ length: 5 }).map((_, j) => <Star key={j} size={11} className={j < r.rating ? 'text-review' : 'text-line-strong'} fill={j < r.rating ? 'var(--review)' : 'none'} />)}</span>
                </div>
                <p className="mt-1 text-xs text-mute">{r.text}</p>
                <div className="mt-2 flex gap-2">
                  {r.critical
                    ? <button onClick={() => respond(r.sku, r.theme)} className="rounded-md border border-review bg-review-bg px-2.5 py-1 text-xs text-review hover:opacity-90">Respond -&gt; review</button>
                    : <Tag tone="pos">templated answer auto-sent</Tag>}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-[10px] border border-accent bg-surface px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-text">Defect signal: "colour fastness" - 6 mentions / 14 days</span>
              <button onClick={() => defectSignal('colour fastness')} className="rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white hover:opacity-90">Fix catalog -&gt; review</button>
            </div>
            <div className="mt-1 text-[11px] text-mute">Reviews + returns clustered into a defect signal; the loop closes with a catalog correction.</div>
          </div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Product Q&A</h2>
          <div className="space-y-2">
            {QA.map((q, i) => (
              <div key={i} className="flex items-start justify-between gap-3 rounded-[10px] border border-line bg-surface px-4 py-3">
                <div className="flex items-start gap-2">
                  <MessageSquare size={13} className="mt-0.5 text-mute" />
                  <div><div className="text-sm text-dim">{q.q}</div><div className="text-[11px] text-mute">{q.sku}</div></div>
                </div>
                <Tag tone="pos">auto-answered</Tag>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-[10px] border border-line bg-surface px-4 py-3 text-xs text-dim">
            Suspected fake reviews are flagged for removal; templated Q&A auto-answers, novel questions route to you.
          </div>
        </div>
      </div>
    </div>
  );
}
