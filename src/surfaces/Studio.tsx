import { useState } from 'react';
import { Camera, Sparkles, Wand2, ShieldCheck } from 'lucide-react';
import { useStore } from '../store/useStore';
import { buildDecision } from '../lib/buildDecision';
import { computeLandedMargin } from '../lib/landedMargin';
import { DEMO_NOW } from '../lib/util';
import { PageHeader, ProvenanceTag, Tag } from '../components/primitives';
import type { DecisionOption, Provenance } from '../types';

const proj = (c: number): Provenance => ({ basis: 'projected', confidence: c, source: 'vision', asOf: DEMO_NOW });
const meas = (): Provenance => ({ basis: 'measured', source: 'studio', asOf: DEMO_NOW });

const NEW = { title: 'Cotton Kurta Set - Mustard', category: 'fashion', pricePaise: 149900, weightGrams: 400, zone: 'ZONAL' as const, returnPropensity: 0.18 };
const FIELDS = [
  { label: 'Title', value: NEW.title, conf: 0.94 },
  { label: 'Category', value: 'Fashion (Apparel)', conf: 0.97 },
  { label: 'L x B x H (from photo)', value: '28 x 22 x 4 cm', conf: 0.86 },
  { label: 'Weight class (from photo)', value: '0.5 kg slab', conf: 0.83 },
  { label: 'Material', value: 'Cotton', conf: 0.9 },
  { label: 'Colour', value: 'Mustard', conf: 0.95 },
];

export function Studio() {
  const [extracted, setExtracted] = useState(false);
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const addDecision = useStore((s) => s.addDecision);
  const openDecision = useStore((s) => s.openDecision);

  const blocked = world.skus.find((s) => s.sellerId === sellerId && s.status === 'blocked');
  const lowq = world.skus.filter((s) => s.sellerId === sellerId).slice().sort((a, b) => a.qualityScore - b.qualityScore)[0];

  function snapToLive() {
    const lm = computeLandedMargin({ category: NEW.category, sellingPricePaise: NEW.pricePaise, qty: 1, weightGrams: NEW.weightGrams, zone: NEW.zone, returnPropensity: NEW.returnPropensity, weightProvenance: proj(0.86) });
    const month = 20;
    const options: DecisionOption[] = [
      { optionId: 'opt-a', label: 'Publish as drafted', confidence: 0.86, landedMargin: lm, deltaPaise: lm.netPaise * month, reversible: true, lowValue: false, recommended: true },
      { optionId: 'opt-b', label: 'Publish after manual edits', confidence: 0.71, landedMargin: lm, deltaPaise: Math.round(lm.netPaise * month * 0.9), reversible: true, lowValue: false },
      { optionId: 'opt-c', label: 'Save as draft only', confidence: 0.6, landedMargin: lm, deltaPaise: 0, reversible: true, lowValue: true },
    ];
    const d = buildDecision({
      sellerId, agentId: 'listing', domainLabel: 'Catalog / Listings',
      title: `Snap-to-live: publish new listing - ${NEW.title}`,
      rationale: 'Listing drafted from one photo: copy, attributes and dimensions extracted. New listings route to review before they go live.',
      evidence: FIELDS.map((f) => ({ label: f.label, value: f.value, provenance: proj(f.conf) })),
      options, recommendedOptionId: 'opt-a', writeBackTarget: 'Catalog / Listings',
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  function autoFixQuality() {
    if (!lowq) return;
    const lm = computeLandedMargin({ category: lowq.category, sellingPricePaise: lowq.pricePaise, qty: 1, weightGrams: lowq.weightGrams, zone: lowq.zone, returnPropensity: lowq.returnPropensity });
    const d = buildDecision({
      sellerId, agentId: 'listing', domainLabel: 'Catalog / Listings',
      title: `Auto-fixed image to spec on ${lowq.title}`,
      rationale: 'White-background fill and crop corrected to catalog spec. Small and reversible - auto-executed.',
      evidence: [{ label: 'Image spec', value: 'corrected', provenance: meas() }],
      options: [{ optionId: 'opt-a', label: 'Auto-fix to spec', confidence: 0.98, landedMargin: lm, deltaPaise: 0, reversible: true, lowValue: true, recommended: true }],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Catalog / Listings', sku: lowq.sku,
    });
    addDecision(d); // auto-executed - lands in the Terminal feed, no drawer
  }

  function selfHeal() {
    if (!blocked) return;
    const lm = computeLandedMargin({ category: blocked.category, sellingPricePaise: blocked.pricePaise, qty: 1, weightGrams: blocked.weightGrams, zone: blocked.zone, returnPropensity: blocked.returnPropensity });
    const d = buildDecision({
      sellerId, agentId: 'listing', domainLabel: 'Catalog / Listings',
      title: `Self-heal blocked listing - ${blocked.title}`,
      rationale: 'Diagnosed the block (image-spec violation), generated a compliant image and resubmitted. Reactivation needs a policy call, so it routes to you.',
      evidence: [
        { label: 'Block reason', value: 'Image: white-bg fill < 85%', provenance: meas() },
        { label: 'Fix applied', value: 'background + crop to spec', provenance: proj(0.9) },
        { label: 'Quality score', value: `${blocked.qualityScore} -> 86`, provenance: proj(0.88) },
      ],
      options: [
        { optionId: 'opt-a', label: 'Approve fix and reactivate', confidence: 0.8, landedMargin: lm, deltaPaise: 0, reversible: false, lowValue: true, recommended: true },
        { optionId: 'opt-b', label: 'Keep blocked', confidence: 0.5, landedMargin: lm, deltaPaise: 0, reversible: true, lowValue: true },
      ],
      recommendedOptionId: 'opt-a', writeBackTarget: 'Catalog / Listings', guardrails: ['policy_violating'], sku: blocked.sku,
    });
    addDecision(d);
    openDecision(d.decisionId);
  }

  return (
    <div>
      <PageHeader title="Studio" sub="Snap a photo, get a review-first listing draft: copy, attributes, dimensions and a shipping weight class - every field marked with its confidence. Nothing publishes until you approve." />

      <div className="grid grid-cols-2 gap-4">
        {/* snap-to-list */}
        <div className="rounded-[10px] border border-line bg-surface p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-text"><Camera size={15} className="text-accent" /> Snap-to-live</div>
          <div className="mb-3 flex aspect-[5/3] items-center justify-center rounded-md border border-dashed border-line-strong bg-surface-2 text-sm text-mute">
            product photo - drop to extract
          </div>
          {!extracted ? (
            <button onClick={() => setExtracted(true)} className="w-full rounded-[10px] bg-accent py-2 text-sm font-medium text-white hover:opacity-90">Extract attributes</button>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs uppercase tracking-wide text-mute">Extracted</span>
                <Tag tone="review">review-first draft</Tag>
              </div>
              <div className="overflow-hidden rounded-md border border-line">
                {FIELDS.map((f, i) => (
                  <div key={i} className="flex items-center justify-between border-b border-line bg-surface px-3 py-1.5 last:border-0">
                    <span className="flex items-center gap-2 text-xs text-dim"><ProvenanceTag p={proj(f.conf)} /> {f.label}</span>
                    <span className="font-mono text-xs text-text">{f.value}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 text-[11px] text-mute">Dimensions are AI-estimated - verify before they feed shipping cost and weight-discrepancy disputes.</div>
              <button onClick={snapToLive} className="mt-3 w-full rounded-[10px] bg-accent py-2 text-sm font-medium text-white hover:opacity-90">Create review-first draft -&gt;</button>
            </>
          )}
        </div>

        {/* beautification */}
        <div className="rounded-[10px] border border-line bg-surface p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-text"><Sparkles size={15} className="text-projected" /> Image beautification</div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="mb-1 text-[11px] uppercase tracking-wide text-mute">Before</div>
              <div className="flex aspect-square items-center justify-center rounded-md border border-line bg-surface-2 text-xs text-mute">raw photo</div>
            </div>
            <div>
              <div className="mb-1 text-[11px] uppercase tracking-wide text-mute">After</div>
              <div className="flex aspect-square items-center justify-center rounded-md border border-projected bg-surface-2 text-xs text-projected">white-bg + crop</div>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-md border border-line bg-surface-2 px-3 py-2 text-xs">
            <span className="flex items-center gap-2 text-dim"><ShieldCheck size={13} className="text-auto" /> Spec compliance</span>
            <Tag tone="pos">passes - min res, white-bg fill 92%</Tag>
          </div>
        </div>
      </div>

      {/* AI elevations */}
      <h2 className="mb-2 mt-6 text-sm font-semibold text-text">AI elevations</h2>
      <div className="grid grid-cols-3 gap-3">
        <ActionCard icon={<Wand2 size={15} className="text-onetap" />} title="Quality auto-fix" body={lowq ? `${lowq.title} - quality ${lowq.qualityScore}/100. Standardise image + fill missing attribute.` : 'All listings at spec.'} cta="Auto-fix (auto-executes)" onClick={autoFixQuality} disabled={!lowq} />
        <ActionCard icon={<ShieldCheck size={15} className="text-review" />} title="Blocked-listing self-heal" body={blocked ? `${blocked.title} is blocked. Diagnose, fix the image, resubmit for reactivation.` : 'No blocked listings.'} cta="Diagnose & self-heal -&gt; review" onClick={selfHeal} disabled={!blocked} />
        <ActionCard icon={<Sparkles size={15} className="text-projected" />} title="Copy + languages" body="Auto-write title, highlights and keywords in English + Hindi/Tamil. Review-first draft." cta="Generate copy" onClick={() => {}} />
      </div>
    </div>
  );
}

function ActionCard({ icon, title, body, cta, onClick, disabled }: { icon: React.ReactNode; title: string; body: string; cta: string; onClick: () => void; disabled?: boolean }) {
  return (
    <div className="flex flex-col rounded-[10px] border border-line bg-surface p-4">
      <div className="mb-1 flex items-center gap-2 text-sm font-medium text-text">{icon} {title}</div>
      <p className="mb-3 flex-1 text-xs text-mute">{body}</p>
      <button onClick={onClick} disabled={disabled} className="rounded-md border border-line bg-surface-2 py-1.5 text-xs text-dim hover:border-line-strong hover:text-text disabled:opacity-40">{cta}</button>
    </div>
  );
}
