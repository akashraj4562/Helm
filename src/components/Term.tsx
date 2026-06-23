import { useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { GLOSSARY } from '../lib/glossary';

// An inline term with an instant hover tooltip (PRODUCT-REVIEW P1). Decodes an acronym in place so a
// first-time user never needs the README.
export function Term({ k, children }: { k?: string; children: React.ReactNode }) {
  const key = k ?? (typeof children === 'string' ? children : '');
  const def = GLOSSARY[key];
  if (!def) return <>{children}</>;
  return (
    <span className="group relative cursor-help border-b border-dotted border-mute/60">
      {children}
      <span className="pointer-events-none absolute bottom-full left-0 z-50 mb-1.5 hidden w-64 rounded-md border border-line bg-surface-2 px-2.5 py-1.5 text-[11px] font-normal normal-case leading-snug text-dim shadow-xl group-hover:block">
        <span className="font-semibold text-text">{key}</span> - {def}
      </span>
    </span>
  );
}

// A "?" trigger in the top bar that opens the full glossary (searchable) - the in-product manual.
export function GlossaryButton() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const entries = Object.entries(GLOSSARY).filter(([k, v]) => !q || (k + v).toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <button onClick={() => setOpen(true)} title="Glossary" className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface-2 text-mute hover:border-line-strong hover:text-dim">
        <BookOpen size={13} />
      </button>
      {open && (
        <>
          <button className="fixed inset-0 z-30" aria-label="Close" onClick={() => setOpen(false)} />
          <div className="absolute right-6 top-14 z-40 flex max-h-[70vh] w-[420px] flex-col rounded-[10px] border border-line bg-surface-2 p-3 shadow-2xl">
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-text"><BookOpen size={13} className="text-accent" /> Glossary <span className="text-mute">- the product, in plain words</span></div>
            <div className="mb-2 flex items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-1.5">
              <Search size={13} className="shrink-0 text-mute" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter terms..." className="w-full bg-transparent text-[13px] text-text placeholder:text-mute focus:outline-none" />
            </div>
            <div className="space-y-1.5 overflow-y-auto">
              {entries.map(([k, v]) => (
                <div key={k} className="rounded-md border border-line bg-surface px-3 py-2">
                  <div className="text-[13px] font-medium text-text">{k}</div>
                  <div className="text-[11px] leading-snug text-mute">{v}</div>
                </div>
              ))}
              {entries.length === 0 && <div className="px-1 py-3 text-center text-xs text-mute">No matching term.</div>}
            </div>
          </div>
        </>
      )}
    </>
  );
}
