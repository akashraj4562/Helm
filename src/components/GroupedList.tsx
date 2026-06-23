import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export type ListGroup<T> = {
  key: string;
  title: string;
  summary?: React.ReactNode; // the key number + worst status shown on the collapsed face
  items: T[];
};

// Progressive disclosure (BUILD-PLAN S7): no flat lists. Collapsible group summaries -> rows.
export function GroupedList<T>({
  groups,
  renderItem,
  defaultOpen,
}: {
  groups: ListGroup<T>[];
  renderItem: (item: T) => React.ReactNode;
  defaultOpen?: string;
}) {
  const [open, setOpen] = useState<Record<string, boolean>>(() => (defaultOpen ? { [defaultOpen]: true } : {}));
  return (
    <div className="overflow-hidden rounded-[10px] border border-line">
      {groups.map((g, gi) => {
        const isOpen = open[g.key] ?? false;
        return (
          <div key={g.key} className={gi > 0 ? 'border-t border-line' : ''}>
            <button
              onClick={() => setOpen((o) => ({ ...o, [g.key]: !isOpen }))}
              className="flex w-full items-center justify-between bg-surface-2 px-4 py-2.5 text-left hover:bg-surface-3"
            >
              <span className="flex items-center gap-2 text-sm font-medium text-text">
                {isOpen ? <ChevronDown size={15} className="text-mute" /> : <ChevronRight size={15} className="text-mute" />}
                {g.title}
                <span className="text-xs font-normal text-mute">({g.items.length})</span>
              </span>
              <span className="text-xs text-dim">{g.summary}</span>
            </button>
            {isOpen && (
              <div className="divide-y divide-line">
                {g.items.map((item, i) => (
                  <div key={i} className="bg-surface px-4 py-2.5">
                    {renderItem(item)}
                  </div>
                ))}
                {g.items.length === 0 && <div className="bg-surface px-4 py-3 text-xs text-mute">Nothing here right now.</div>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
