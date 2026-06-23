import { Check } from 'lucide-react';
import { PageHeader, Tag } from '../../components/primitives';

const STEPS: [string, 'done' | 'pending'][] = [
  ['Mobile + email verification (OTP)', 'done'],
  ['Business & tax details (GSTIN / PAN)', 'done'],
  ['KYC documents - names-match check', 'done'],
  ['Bank setup - penny-drop verified', 'done'],
  ['e-Signature', 'done'],
  ['Store profile', 'done'],
  ['Pickup / warehouse address - pincode serviceable', 'done'],
  ['Fulfilment model (FBF / self-ship / hybrid)', 'done'],
  ['Brand approval / trademark', 'pending'],
];

export function Onboarding() {
  const done = STEPS.filter((s) => s[1] === 'done').length;
  const pct = Math.round((done / STEPS.length) * 100);
  return (
    <div>
      <PageHeader title="M1 - Onboarding & Registration" sub="A guided, resumable flow that gates the seller until complete. The Listing and Compliance agents pre-fill and validate documents and predict serviceability." right={<Tag tone="accent">Onboarding</Tag>} />

      <div className="mb-5 rounded-[10px] border border-line bg-surface p-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="text-text">Completion</span>
          <span className="font-mono text-text">{pct}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface-2"><span className="block h-full bg-accent" style={{ width: `${pct}%` }} /></div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs text-mute">Estimated time-to-live: ~1 day (agent-predicted)</span>
          <button disabled={pct < 100} className="rounded-md bg-auto px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40">Go live</button>
        </div>
      </div>

      <div className="space-y-2">
        {STEPS.map(([label, st]) => (
          <div key={label} className="flex items-center justify-between rounded-[10px] border border-line bg-surface px-4 py-2.5">
            <span className="flex items-center gap-2.5 text-sm">
              <span className={`flex h-5 w-5 items-center justify-center rounded-full ${st === 'done' ? 'bg-auto text-white' : 'border border-line-strong text-mute'}`}>{st === 'done' ? <Check size={12} /> : ''}</span>
              <span className={st === 'done' ? 'text-dim' : 'text-text'}>{label}</span>
            </span>
            <Tag tone={st === 'done' ? 'pos' : 'review'}>{st === 'done' ? 'verified' : 'pending'}</Tag>
          </div>
        ))}
      </div>
    </div>
  );
}
