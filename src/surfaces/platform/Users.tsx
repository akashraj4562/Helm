import { useStore } from '../../store/useStore';
import { PageHeader, Tag } from '../../components/primitives';

const USERS: [string, string, string, 'active' | 'invited'][] = [
  ['Arjun Mehta', 'Admin / Owner', 'everything', 'active'],
  ['Meera Nair', 'Operations Manager', 'listings, orders, returns (not pricing/stock)', 'active'],
  ['Sana Khan', 'Catalog Manager', 'listings, content', 'active'],
  ['Dev Rao', 'Ads Manager', 'campaigns, budgets', 'invited'],
];

export function Users() {
  const role = useStore((s) => s.rbacRole);
  return (
    <div>
      <PageHeader title="M17 - Users & Roles" sub="Multiple users under one seller account with scoped permissions, enforced across every surface. The Role switcher (top bar) previews each scope." right={<Tag tone="accent">Settings</Tag>} />

      <div className="mb-4 rounded-[10px] border border-line bg-surface-2 px-4 py-2.5 text-xs text-dim">Previewing as: <span className="font-mono text-accent">{role.replaceAll('_', ' ')}</span> - switch in the top bar to see what each role can and cannot do.</div>

      <div className="overflow-hidden rounded-[10px] border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-mute">
            <tr><th className="px-3 py-2 font-medium">User</th><th className="px-3 py-2 font-medium">Role</th><th className="px-3 py-2 font-medium">Scope</th><th className="px-3 py-2 font-medium">Status</th><th className="px-3 py-2 font-medium"></th></tr>
          </thead>
          <tbody className="bg-surface">
            {USERS.map(([name, r, scope, st]) => (
              <tr key={name} className="border-t border-line">
                <td className="px-3 py-2 text-dim">{name}</td>
                <td className="px-3 py-2 text-dim">{r}</td>
                <td className="px-3 py-2 text-xs text-mute">{scope}</td>
                <td className="px-3 py-2"><Tag tone={st === 'active' ? 'pos' : 'review'}>{st}</Tag></td>
                <td className="px-3 py-2 text-right"><button className="text-xs text-mute hover:text-dim">{st === 'active' ? 'edit / deactivate' : 'resend'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="mt-3 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">Invite user</button>
    </div>
  );
}
