import { useNavigate } from 'react-router-dom';
import { PageHeader, Tag } from '../../components/primitives';

const CHANNELS: [string, string, boolean, string][] = [
  ['Marketplace (core)', 'Full catalog', true, '34 SKUs live'],
  ['Value / Shopsy', 'Price-sensitive sub-channel', true, '21 SKUs - channel price'],
  ['Quick-commerce / Minutes', '10-min delivery, FC-proximate', false, 'eligible: 6 SKUs'],
  ['International', 'Cross-border', false, 'simulate first'],
];

export function Channels() {
  const navigate = useNavigate();
  return (
    <div>
      <PageHeader title="M31 - Multi-Channel Syndication" sub="Syndicate the same catalog across sub-channels with channel-specific price and availability. Channel expansion is a Simulate scenario." right={<Tag tone="accent">Channels</Tag>} />

      <div className="mb-6 space-y-2">
        {CHANNELS.map(([name, desc, on, meta]) => (
          <div key={name} className="flex items-center justify-between rounded-[10px] border border-line bg-surface px-4 py-3">
            <div>
              <div className="flex items-center gap-2 text-sm text-text">{name} {on ? <Tag tone="pos">syndicated</Tag> : <Tag tone="mute">off</Tag>}</div>
              <div className="text-[11px] text-mute">{desc} - {meta}</div>
            </div>
            {on ? <button className="rounded-md border border-line px-2.5 py-1 text-xs text-mute hover:text-dim">manage</button>
              : <button onClick={() => navigate('/simulate')} className="rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white hover:opacity-90">Simulate expansion</button>}
          </div>
        ))}
      </div>

      <h2 className="mb-2 text-sm font-semibold text-text">Advanced growth</h2>
      <div className="grid grid-cols-4 gap-3">
        {['Off-platform / DSP ads', 'Sampling program', 'Influencer program', 'Cataloging / photoshoot'].map((g) => (
          <div key={g} className="rounded-[10px] border border-line bg-surface px-4 py-3 text-sm text-dim">{g}</div>
        ))}
      </div>
    </div>
  );
}
