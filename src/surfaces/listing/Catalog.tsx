import { useState } from 'react';
import { Check } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { formatINR } from '../../lib/format';
import { GroupedList, type ListGroup } from '../../components/GroupedList';
import { PageHeader, Tag } from '../../components/primitives';
import type { Sku, SkuStatus } from '../../types';

const STEPS = ['Category', 'Core details', 'Media', 'Keywords', 'Pricing & fulfilment', 'QC & go-live'];
const STEP_BODY = [
  'Pick or match the category. Helm predicts it from the title/photo - Fashion (Apparel) at 97%.',
  'Brand, attribute-driven title, description and highlights. Auto-written, review-first.',
  'Images enforced to spec: min resolution, white-bg fill >= 85%, no text/watermark. Plus optional A+ content.',
  'Backend search keywords / SEO - generated from the attributes and top search terms.',
  'MRP, selling price, procurement SLA, fulfilment model (FBF / self-ship / hybrid).',
  'QC checks run, then the "Approve & start selling" gate. Nothing goes live until you approve.',
];

const STATUS_ORDER: SkuStatus[] = ['draft', 'qc_pending', 'active', 'inactive', 'blocked', 'suppressed', 'archived'];

export function Catalog() {
  const [step, setStep] = useState(0);
  const world = useStore((s) => s.world);
  const sellerId = useStore((s) => s.activeSellerId);
  const skus = world.skus.filter((s) => s.sellerId === sellerId);
  const lowq = skus.slice().sort((a, b) => a.qualityScore - b.qualityScore)[0];

  const groups: ListGroup<Sku>[] = STATUS_ORDER.map((st) => {
    const items = skus.filter((s) => s.status === st);
    return { key: st, title: st.replaceAll('_', ' '), items, summary: st === 'blocked' && items.length ? 'needs a policy call' : `${items.length} SKUs` };
  });

  return (
    <div>
      <PageHeader title="M3 - Catalog Management" sub="The add-a-listing flow, the listing lifecycle, and a quality score with a fix checklist." right={<Tag tone="accent">Listing</Tag>} />

      {/* add-a-listing stepper */}
      <div className="mb-6 rounded-[10px] border border-line bg-surface p-4">
        <div className="mb-3 flex items-center gap-1">
          {STEPS.map((s, i) => (
            <button key={s} onClick={() => setStep(i)} className="flex flex-1 items-center gap-2">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${i < step ? 'bg-auto text-white' : i === step ? 'bg-accent text-white' : 'border border-line text-mute'}`}>
                {i < step ? <Check size={12} /> : i + 1}
              </span>
              <span className={`hidden truncate text-xs lg:block ${i === step ? 'text-text' : 'text-mute'}`}>{s}</span>
              {i < STEPS.length - 1 && <span className="h-px flex-1 bg-line" />}
            </button>
          ))}
        </div>
        <div className="rounded-md border border-line bg-surface-2 px-4 py-3">
          <div className="text-xs uppercase tracking-wide text-mute">Step {step + 1} - {STEPS[step]}</div>
          <p className="mt-1 text-sm text-dim">{STEP_BODY[step]}</p>
        </div>
        <div className="mt-3 flex justify-end gap-2">
          <button onClick={() => setStep((s) => Math.max(0, s - 1))} className="rounded-md border border-line px-3 py-1.5 text-xs text-dim hover:bg-surface-2">Back</button>
          {step < STEPS.length - 1 ? (
            <button onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))} className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">Next</button>
          ) : (
            <button className="rounded-md bg-auto px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">Approve & start selling</button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2">
          <h2 className="mb-2 text-sm font-semibold text-text">Listing lifecycle ({skus.length} SKUs)</h2>
          <GroupedList
            groups={groups}
            defaultOpen="blocked"
            renderItem={(s) => (
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-mute">{s.sku}</span>
                  <span className="text-sm text-dim">{s.title}</span>
                </span>
                <span className="flex items-center gap-3 text-xs">
                  <span className="font-mono text-mute">Q {s.qualityScore}</span>
                  <span className="font-mono text-dim">{formatINR(s.pricePaise)}</span>
                </span>
              </div>
            )}
          />
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Quality score</h2>
          {lowq && (
            <div className="rounded-[10px] border border-line bg-surface p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-dim">{lowq.title}</span>
                <span className={`font-mono text-lg font-semibold ${lowq.qualityScore < 60 ? 'text-escalate' : 'text-review'}`}>{lowq.qualityScore}</span>
              </div>
              <div className="mt-3 space-y-1.5 text-xs">
                {[['Add missing attribute: Material', false], ['Image: white-bg fill < 85%', false], ['Title within 80 chars', true], ['At least 3 images', true]].map(([label, done], i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className={`flex h-4 w-4 items-center justify-center rounded-full ${done ? 'bg-auto text-white' : 'border border-line text-mute'}`}>{done ? <Check size={10} /> : ''}</span>
                    <span className={done ? 'text-mute line-through' : 'text-dim'}>{label}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 text-[11px] text-mute">The Listing agent auto-fixes the reversible items; the rest route to review. See Studio.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
