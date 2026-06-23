import { useStore } from '../../store/useStore';
import { formatIST } from '../../lib/format';
import { DEMO_NOW } from '../../lib/util';
import { PageHeader, Tag } from '../../components/primitives';

const INTEGRATIONS: [string, string, 'pos' | 'review'][] = [
  ['KYC / GSTIN / PAN', 'verified', 'pos'],
  ['Bank penny-drop', 'verified', 'pos'],
  ['Payments & settlements', 'UTRs flowing', 'pos'],
  ['Courier network', 'AWBs tracking', 'pos'],
  ['GST e-invoicing', 'IRN + QR generated', 'pos'],
  ['e-Way bills', 'active', 'pos'],
  ['Notifications', 'email/SMS/WhatsApp/push', 'pos'],
  ['Aadhaar e-sign', '1 pending', 'review'],
];
const AUDIT: [string, string, string][] = [
  ['Meera (Operator)', 'changed price on SKU-0007', '12m ago'],
  ['Pricing agent', 'auto-repriced SKU-0012 (approved)', '34m ago'],
  ['Arjun (Owner)', 'approved 600-unit reorder', '1h ago'],
  ['Ops Manager', 'dispatched OD-0042', '2h ago'],
  ['Returns agent', 'auto-filed SPF claim CLM-9742', '3h ago'],
];

export function Platform() {
  const seller = useStore((s) => s.world.sellers.find((x) => x.sellerId === s.activeSellerId)!);
  return (
    <div>
      <PageHeader title="M20 - Auth, Security & Integrations" sub="Login, 2FA and sessions, the external integrations rendered with live-looking data, and an audit log of every consequential action - including agent decisions approved or overridden." right={<Tag tone="accent">Platform</Tag>} />

      <div className="grid grid-cols-3 gap-6">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Session & security</h2>
          <div className="space-y-2 rounded-[10px] border border-line bg-surface p-4 text-sm">
            <Row k="Signed in" v={`${seller.name} - Admin`} />
            <Row k="2FA" v="enabled (OTP)" />
            <Row k="SSO" v="Google - Apple" />
            <Row k="Active sessions" v="2 devices" />
            <Row k="Last login" v={formatIST(DEMO_NOW)} />
          </div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Integrations</h2>
          <div className="space-y-2">
            {INTEGRATIONS.map(([name, status, tone]) => (
              <div key={name} className="flex items-center justify-between rounded-md border border-line bg-surface px-3 py-2 text-xs">
                <span className="text-dim">{name}</span>
                <Tag tone={tone}>{status}</Tag>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-text">Audit log</h2>
          <div className="space-y-1.5">
            {AUDIT.map(([who, what, when], i) => (
              <div key={i} className="rounded-md border border-line bg-surface px-3 py-2">
                <div className="text-xs text-dim"><span className="text-text">{who}</span> {what}</div>
                <div className="text-[10px] text-mute">{when}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex items-center justify-between border-b border-line pb-2 last:border-0"><span className="text-mute">{k}</span><span className="text-dim">{v}</span></div>;
}
