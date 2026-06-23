import { useState } from 'react';
import { Check, Download, Upload, X } from 'lucide-react';
import { PageHeader, Tag } from '../../components/primitives';

type Row = { sku: string; title: string; price: string; mrp: string; error?: string };
const ROWS: Row[] = [
  { sku: 'KL-2201', title: 'Steel Water Bottle 1L', price: '499', mrp: '699' },
  { sku: 'KL-2202', title: 'Cotton Kurta - Navy', price: '1299', mrp: '1999' },
  { sku: 'KL-2203', title: 'Yoga Mat 6mm', price: '899', mrp: '1299' },
  { sku: 'KL-2204', title: 'Bluetooth Speaker', price: '', mrp: '2499', error: 'Selling price is required' },
  { sku: 'KL-2205', title: 'Filter Coffee 500g', price: '349', mrp: '399' },
  { sku: 'KL-2206', title: 'Desk Organizer', price: '799', mrp: '599', error: 'Selling price exceeds MRP' },
  { sku: 'KL-2207', title: 'Sketchbook A4', price: '199', mrp: '299' },
  { sku: 'KL-2208', title: 'Running Shoes', price: '2199', mrp: '3499' },
];

export function SkuListing() {
  const [validated, setValidated] = useState(false);
  const [imported, setImported] = useState(false);
  const ok = ROWS.filter((r) => !r.error);
  const bad = ROWS.filter((r) => r.error);

  return (
    <div>
      <PageHeader title="M4 - Listing of SKUs" sub="Single create/edit with variant grouping, and bulk upload with row-by-row validation and partial-success import." right={<Tag tone="accent">Listing</Tag>} />

      <div className="grid grid-cols-3 gap-6">
        {/* single */}
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Single SKU</h2>
          <div className="space-y-2 rounded-[10px] border border-line bg-surface p-4">
            <Field label="Title" value="Cotton Kurta Set - Mustard" />
            <Field label="Category" value="Fashion (Apparel)" />
            <div className="grid grid-cols-2 gap-2">
              <Field label="MRP" value="₹1,999" />
              <Field label="Selling price" value="₹1,499" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Stock" value="120" />
              <Field label="Weight (g)" value="400" />
            </div>
            <div className="flex items-center justify-between pt-1 text-[11px] text-mute">
              <span>Variant group: Kurta Set (S/M/L/XL)</span>
              <Tag tone="mute">4 variants</Tag>
            </div>
            <button className="mt-1 w-full rounded-[10px] bg-accent py-2 text-sm font-medium text-white hover:opacity-90">Save (review-first)</button>
          </div>
        </div>

        {/* bulk */}
        <div className="col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-text">Bulk SKU upload</h2>
            <button className="flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2.5 py-1 text-xs text-dim hover:border-line-strong"><Download size={13} /> Template</button>
          </div>
          <div className="overflow-hidden rounded-[10px] border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-mute">
                <tr><th className="px-3 py-2 font-medium">SKU</th><th className="px-3 py-2 font-medium">Title</th><th className="px-3 py-2 font-medium">Price</th><th className="px-3 py-2 font-medium">MRP</th>{validated && <th className="px-3 py-2 font-medium">Result</th>}</tr>
              </thead>
              <tbody className="bg-surface">
                {ROWS.map((r) => (
                  <tr key={r.sku} className="border-t border-line">
                    <td className="px-3 py-2 font-mono text-xs text-dim">{r.sku}</td>
                    <td className="px-3 py-2 text-dim">{r.title}</td>
                    <td className="px-3 py-2 font-mono text-xs text-dim">{r.price ? `₹${r.price}` : '-'}</td>
                    <td className="px-3 py-2 font-mono text-xs text-dim">₹{r.mrp}</td>
                    {validated && (
                      <td className="px-3 py-2 text-xs">
                        {r.error ? <span className="flex items-center gap-1 text-escalate"><X size={12} /> {r.error}</span> : <span className="flex items-center gap-1 text-auto"><Check size={12} /> valid</span>}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex items-center justify-between">
            <div className="text-xs text-mute">
              {!validated ? `${ROWS.length} rows ready to validate` : <span><span className="text-auto">{ok.length} valid</span> - <span className="text-escalate">{bad.length} errors</span> (partial success allowed)</span>}
            </div>
            {!validated ? (
              <button onClick={() => setValidated(true)} className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">Validate {ROWS.length} rows</button>
            ) : imported ? (
              <Tag tone="pos">Imported {ok.length} - {bad.length} skipped</Tag>
            ) : (
              <button onClick={() => setImported(true)} className="flex items-center gap-1.5 rounded-md bg-auto px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"><Upload size={13} /> Import {ok.length} valid</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="mb-1 text-[11px] uppercase tracking-wide text-mute">{label}</div>
      <div className="rounded-md border border-line bg-surface-2 px-3 py-1.5 text-sm text-dim">{value}</div>
    </div>
  );
}
