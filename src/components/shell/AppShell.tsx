import { useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, ChevronDown, ChevronRight, FlaskConical, LayoutGrid, ListChecks, Network,
  Server, ShieldCheck, Sparkles, TrendingUp, Trophy, Wallet, Compass, Receipt, Boxes, Truck, BarChart3,
  Megaphone, Users, Store, CreditCard,
} from 'lucide-react';
import type { Persona, RbacRole } from '../../types';
import { useStore } from '../../store/useStore';
import { MODULES, MODULE_GROUPS, type ModuleGroup } from '../../lib/modules';
import { navView, pathAllowed, ROLE_LABEL, type NavView } from '../../lib/access';
import { brandWorld } from '../../lib/brandSeed';
import { DecisionTerminalRail } from '../DecisionTerminalRail';
import { EvidenceDrawer } from '../EvidenceDrawer';
import { AskPanel } from '../AskPanel';
import { GlossaryButton } from '../Term';

const AI_NAV = [
  { to: '/today', label: 'Today', icon: LayoutGrid },
  { to: '/decisions', label: 'Decisions', icon: ListChecks },
  { to: '/studio', label: 'Studio', icon: Sparkles },
  { to: '/simulate', label: 'Simulate', icon: FlaskConical },
  { to: '/scale', label: 'Logistics (SCALE)', icon: Truck },
  { to: '/selection', label: 'Selection', icon: Compass },
  { to: '/playground', label: 'Playground', icon: Boxes },
  { to: '/growth', label: 'Growth & P&L', icon: TrendingUp },
  { to: '/pnl', label: 'Seller P&L', icon: Receipt },
  { to: '/cash', label: 'Cash', icon: Wallet },
  { to: '/wins', label: 'Wins', icon: Trophy },
  { to: '/policy', label: 'Policy Engine', icon: ShieldCheck },
  { to: '/console', label: 'Console', icon: Server },
  { to: '/adanalytics', label: 'AdAnalytics', icon: BarChart3 },
  { to: '/brand/campaigns', label: 'Campaign Manager', icon: Megaphone },
  { to: '/brand/audiences', label: 'Audiences', icon: Users },
  { to: '/brand/store', label: 'Brandstore', icon: Store },
  { to: '/brand/wallet', label: 'Wallet & Billing', icon: CreditCard },
  { to: '/architecture', label: 'Architecture', icon: Network },
];

export function AppShell() {
  const viewAs = useStore((s) => s.viewAs);
  const rbacRole = useStore((s) => s.rbacRole);
  const view = navView(viewAs, rbacRole);
  const [dismissed, setDismissed] = useState<Record<string, boolean>>({});
  return (
    <div className="flex h-screen overflow-hidden bg-bg text-text">
      <Sidebar view={view} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar view={view} />
        <main className="flex-1 overflow-y-auto px-6 py-5">
          <FirstRun persona={viewAs} home={view.home} dismissed={!!dismissed[viewAs]} onDismiss={() => setDismissed((d) => ({ ...d, [viewAs]: true }))} />
          <AccessGuard view={view}><Outlet /></AccessGuard>
        </main>
      </div>
      {view.showRail && <DecisionTerminalRail />}
      <EvidenceDrawer />
    </div>
  );
}

const FIRST_RUN: Record<Persona, { title: string; body: string }> = {
  operator: { title: 'You’re the Operator', body: 'The agents handled the overnight run. Start with the calls that need you - each opens a review drawer to Approve, Deny or Override. Everything else is already written back.' },
  owner: { title: 'You’re the Owner', body: 'This is your P&L, reconciled to the ledger. The North-Star (IPOR) leads; recovered Rs is the value the engine protected. Set guardrails in Simulate and the Policy Engine.' },
  admin: { title: 'You’re the Platform-Admin / KAM', body: 'Keep sellers and tenants healthy and the engine calibrated. Signal proposes what to build next; Architecture explains the loop and the engines.' },
  brand: { title: 'You’re the Brand', body: 'Your full-funnel report card across the marketplace, benchmarked vs leaders and competitors. The top opportunity becomes a campaign in one tap - review-first, like every Helm decision.' },
};

// Per-persona first-run orientation (PRODUCT-REVIEW P1) - shown once per persona on its home.
function FirstRun({ persona, home, dismissed, onDismiss }: { persona: Persona; home: string; dismissed: boolean; onDismiss: () => void }) {
  const { pathname } = useLocation();
  if (dismissed || pathname !== home) return null;
  const c = FIRST_RUN[persona];
  return (
    <div className="mb-4 flex items-start justify-between gap-3 rounded-[10px] border border-accent bg-accent-bg px-4 py-2.5">
      <div className="text-xs text-dim"><span className="font-semibold text-accent">{c.title}.</span> {c.body}</div>
      <button onClick={onDismiss} className="shrink-0 rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] text-mute hover:text-dim">Got it</button>
    </div>
  );
}

// Redirect to the persona/role home if the current route is out of this login's scope (RBAC enforced).
function AccessGuard({ view, children }: { view: NavView; children: React.ReactNode }) {
  const { pathname } = useLocation();
  if (!pathAllowed(pathname, view)) return <Navigate to={view.home} replace />;
  return <>{children}</>;
}

function Sidebar({ view }: { view: NavView }) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const aiNav = AI_NAV.filter((n) => view.aiNav.includes(n.to));
  const groups = MODULE_GROUPS.filter((g) => view.moduleGroups.includes(g));
  return (
    <nav className="flex w-60 shrink-0 flex-col overflow-y-auto border-r border-line bg-surface">
      <div className="flex items-center gap-2 px-4 py-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-sm font-bold text-white">H</div>
        <div>
          <div className="text-sm font-semibold leading-none text-text">Helm</div>
          <div className="mt-0.5 text-[10px] text-mute">{view.chrome === 'brand' ? 'Brand intelligence' : 'Seller execution layer'}</div>
        </div>
      </div>

      <div className="px-3">
        <div className="px-2 py-1 text-[10px] uppercase tracking-wide text-mute">Intelligence</div>
        {aiNav.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] ${
                isActive ? 'bg-accent-bg text-accent' : 'text-dim hover:bg-surface-2 hover:text-text'
              }`
            }
          >
            <n.icon size={15} />
            {n.label}
          </NavLink>
        ))}
      </div>

      {groups.length > 0 && (
        <div className="mt-3 px-3 pb-6">
          <div className="px-2 py-1 text-[10px] uppercase tracking-wide text-mute">Operational surface</div>
          {groups.map((group) => {
            const mods = MODULES.filter((m) => m.group === group && m.id !== 'm02');
            const isOpen = openGroups[group] ?? false;
            return (
              <div key={group}>
                <button
                  onClick={() => setOpenGroups((o) => ({ ...o, [group]: !isOpen }))}
                  className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[12px] text-dim hover:bg-surface-2 hover:text-text"
                >
                  {isOpen ? <ChevronDown size={13} className="text-mute" /> : <ChevronRight size={13} className="text-mute" />}
                  {groupLabel(group)}
                  <span className="ml-auto text-[10px] text-mute">{mods.length}</span>
                </button>
                {isOpen && (
                  <div className="ml-3 border-l border-line pl-2">
                    {mods.map((m) => (
                      <NavLink
                        key={m.id}
                        to={`/m/${m.id}`}
                        className={({ isActive }) =>
                          `flex items-center gap-2 rounded-md px-2 py-1 text-[12px] ${
                            isActive ? 'text-accent' : 'text-mute hover:text-dim'
                          }`
                        }
                      >
                        <span className="truncate">{m.title}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </nav>
  );
}

function TopBar({ view }: { view: NavView }) {
  const navigate = useNavigate();
  const viewAs = useStore((s) => s.viewAs);
  const setViewAs = useStore((s) => s.setViewAs);
  const rbacRole = useStore((s) => s.rbacRole);
  const setRbacRole = useStore((s) => s.setRbacRole);
  const [askOpen, setAskOpen] = useState(false);

  return (
    <header className="relative flex h-14 shrink-0 items-center justify-between border-b border-line bg-surface px-6">
      {view.chrome === 'brand' ? <BrandChrome /> : <SellerChrome />}

      <div className="flex items-center gap-2">
        <GlossaryButton />
        <button
          onClick={() => setAskOpen((v) => !v)}
          className="flex items-center gap-1.5 rounded-full border border-accent bg-accent-bg px-3 py-1.5 text-xs font-medium text-accent hover:opacity-90"
        >
          <Activity size={13} /> Ask Helm
        </button>
        <Labeled label="View as">
          <Select
            value={viewAs}
            onChange={(v) => {
              setViewAs(v as Persona);
              navigate(navView(v as Persona, rbacRole).home);
            }}
            options={[
              { value: 'operator', label: 'Operator - Meera' },
              { value: 'owner', label: 'Owner - Arjun' },
              { value: 'admin', label: 'Platform-Admin / KAM' },
              { value: 'brand', label: 'Brand - Advertiser' },
            ]}
          />
        </Labeled>
        {view.chrome === 'seller' && (
          <>
            <SellerSelect />
            <Labeled label="Role">
              <Select
                value={rbacRole}
                onChange={(v) => {
                  setRbacRole(v as RbacRole);
                  navigate(navView(viewAs, v as RbacRole).home);
                }}
                options={(Object.keys(ROLE_LABEL) as RbacRole[]).map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
              />
            </Labeled>
          </>
        )}
      </div>
      {askOpen && <AskPanel onClose={() => setAskOpen(false)} />}
    </header>
  );
}

function SellerChrome() {
  const sellers = useStore((s) => s.world.sellers);
  const activeSellerId = useStore((s) => s.activeSellerId);
  const seller = sellers.find((s) => s.sellerId === activeSellerId)!;
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm font-medium text-text">{seller.name}</span>
      <span className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[11px] text-dim">{seller.tier}</span>
      <span className="rounded border border-accent bg-accent-bg px-1.5 py-0.5 text-[11px] text-accent">{seller.sellerType}</span>
      {seller.tenantId !== 'helm' && <span className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[11px] text-dim">{seller.tenantId}</span>}
      <HealthDot health={seller.health} />
      {seller.payoutOnHold && <span className="rounded border border-escalate bg-escalate-bg px-1.5 py-0.5 text-[11px] text-escalate">payout on hold</span>}
    </div>
  );
}

function SellerSelect() {
  const sellers = useStore((s) => s.world.sellers);
  const activeSellerId = useStore((s) => s.activeSellerId);
  const setActiveSeller = useStore((s) => s.setActiveSeller);
  return (
    <Labeled label="Seller">
      <Select value={activeSellerId} onChange={setActiveSeller} options={sellers.map((s) => ({ value: s.sellerId, label: `${s.name} (${s.sellerType})` }))} />
    </Labeled>
  );
}

function BrandChrome() {
  const activeBrandId = useStore((s) => s.activeBrandId);
  const setActiveBrand = useStore((s) => s.setActiveBrand);
  const bw = brandWorld();
  const brand = bw.brands.find((b) => b.id === activeBrandId) ?? bw.brands[0]!;
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm font-medium text-text">{brand.name}</span>
      <span className="rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[11px] text-dim">{brand.categoryLabel}</span>
      <span className="rounded border border-accent bg-accent-bg px-1.5 py-0.5 text-[11px] text-accent">{brand.aspTier} ASP - GMV #{brand.gmvRank}</span>
      <span className="text-[11px] text-mute">{brand.visibility === 'external' ? 'external advertiser' : 'on-platform'}</span>
      <Labeled label="Brand">
        <Select value={activeBrandId} onChange={setActiveBrand} options={bw.brands.map((b) => ({ value: b.id, label: b.name }))} />
      </Labeled>
    </div>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex items-center gap-1.5">
      <span className="text-[10px] uppercase tracking-wide text-mute">{label}</span>
      {children}
    </label>
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-md border border-line bg-surface-2 px-2 py-1 text-xs text-dim outline-none hover:border-line-strong focus:border-accent"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} className="bg-surface text-text">
          {o.label}
        </option>
      ))}
    </select>
  );
}

function HealthDot({ health }: { health: string }) {
  const map: Record<string, [string, string]> = {
    healthy: ['var(--auto)', 'healthy'],
    at_risk: ['var(--review)', 'at risk'],
    suspended: ['var(--escalate)', 'suspended'],
  };
  const [color, label] = map[health] ?? ['var(--mute)', health];
  return (
    <span className="flex items-center gap-1 text-[11px] text-dim">
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} /> {label}
    </span>
  );
}

function groupLabel(g: ModuleGroup): string {
  return g === 'Pricing, Promotions & Ads' ? 'Pricing & Ads' : g === 'Brand, Intelligence & Channels' ? 'Brand & Channels' : g === 'Settings, Users & Support' ? 'Settings & Support' : g === 'Onboarding & Platform' ? 'Onboarding & Platform' : g;
}
