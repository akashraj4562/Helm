import { PageHeader, Tag } from '../../components/primitives';

const WEBHOOKS: [string, string, 'pos' | 'review'][] = [
  ['order.created', '2,104 delivered', 'pos'],
  ['return.requested', '188 delivered', 'pos'],
  ['payout.processed', '42 delivered', 'pos'],
  ['order.cancelled', '3 failed (retrying)', 'review'],
];
const CONNECTORS: [string, string, boolean][] = [
  ['Unicommerce', 'Order & inventory sync', true],
  ['Tally', 'Accounting export', true],
  ['Shiprocket', 'Courier aggregation', false],
];

export function ApiIntegrations() {
  return (
    <div>
      <PageHeader title="M29 - Developer API & Integrations" sub="API keys, webhooks with a delivery log, and a connector marketplace for ERPs and aggregators." right={<Tag tone="accent">Developer</Tag>} />

      <div className="grid grid-cols-3 gap-6">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">API keys</h2>
          <div className="space-y-2 rounded-[10px] border border-line bg-surface p-4 text-xs">
            <div className="flex items-center justify-between"><span className="text-mute">Live key</span><span className="font-mono text-dim">helm_live_a1b2...9z8y</span></div>
            <div className="flex items-center justify-between"><span className="text-mute">Test key</span><span className="font-mono text-dim">helm_test_c3d4...7x6w</span></div>
            <button className="mt-1 w-full rounded-md border border-line bg-surface-2 py-1.5 text-mute hover:text-dim">Rotate keys</button>
          </div>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Webhooks - delivery log</h2>
          <div className="space-y-2">
            {WEBHOOKS.map(([evt, status, tone]) => (
              <div key={evt} className="flex items-center justify-between rounded-md border border-line bg-surface px-3 py-2 text-xs"><span className="font-mono text-dim">{evt}</span><Tag tone={tone}>{status}</Tag></div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Connectors</h2>
          <div className="space-y-2">
            {CONNECTORS.map(([name, desc, on]) => (
              <div key={name} className="flex items-center justify-between rounded-[10px] border border-line bg-surface px-4 py-2.5">
                <div><div className="text-sm text-dim">{name}</div><div className="text-[11px] text-mute">{desc}</div></div>
                <button className={`rounded-md px-2.5 py-1 text-xs ${on ? 'border border-line text-mute hover:text-dim' : 'bg-accent font-medium text-white'}`}>{on ? 'disconnect' : 'connect'}</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
