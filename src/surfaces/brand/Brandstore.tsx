import { Store, Image, Layout, Check } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { brandWorld } from '../../lib/brandSeed';
import { PageHeader, Tag } from '../../components/primitives';

// Brandstore (PRODUCT-REVIEW P2) - the storefront / brand-page builder + A+ rich content (from M26),
// reused at brand scope. Seeded preview; edit affordances are display-only in the demo.
export function Brandstore() {
  const bw = brandWorld();
  const brand = bw.brands.find((b) => b.id === useStore((s) => s.activeBrandId)) ?? bw.brands[0]!;
  const blocks = [
    { icon: <Image size={14} />, label: 'Hero banner', status: 'published' },
    { icon: <Layout size={14} />, label: 'A+ comparison module', status: 'published' },
    { icon: <Image size={14} />, label: 'Lifestyle gallery', status: 'published' },
    { icon: <Layout size={14} />, label: 'Ingredient story (A+)', status: 'draft' },
  ];
  return (
    <div>
      <PageHeader title="Brandstore" sub={`${brand.name}'s storefront and A+ content. Brand-registry enrolled; the page renders the same blocks buyers see across the marketplace.`} right={<Tag tone="accent">Brand</Tag>} />

      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2 overflow-hidden rounded-[10px] border border-line bg-surface">
          {/* hero preview */}
          <div className="flex h-32 items-center justify-center border-b border-line bg-gradient-to-br from-accent-bg to-surface-2">
            <span className="flex items-center gap-2 text-lg font-semibold text-text"><Store size={18} className="text-accent" /> {brand.name}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 p-3">
            {bw.searchTerms.slice(0, 3).map((t) => (
              <div key={t.keyword} className="rounded-md border border-line bg-surface-2 p-2 text-center">
                <div className="mb-1 h-12 rounded bg-surface" />
                <div className="truncate text-[11px] text-dim">{t.topOrganic}</div>
              </div>
            ))}
          </div>
          <div className="border-t border-line px-3 py-2 text-[11px] text-mute">A+ comparison + ingredient story render below on the live page (seeded preview).</div>
        </div>

        <div className="space-y-2">
          <div className="text-sm font-medium text-text">Content blocks</div>
          {blocks.map((b) => (
            <div key={b.label} className="flex items-center justify-between rounded-[10px] border border-line bg-surface px-3 py-2 text-xs">
              <span className="flex items-center gap-2 text-dim">{b.icon} {b.label}</span>
              <Tag tone={b.status === 'published' ? 'pos' : 'review'}>{b.status}</Tag>
            </div>
          ))}
          <div className="mt-2 flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-3 py-2 text-[11px] text-dim"><Check size={12} className="text-auto" /> Brand registry: enrolled - IP takedown available in Brand Suite (M26).</div>
        </div>
      </div>
    </div>
  );
}
