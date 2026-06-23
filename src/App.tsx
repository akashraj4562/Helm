import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/shell/AppShell';
import { Today } from './surfaces/Today';
import { Decisions } from './surfaces/Decisions';
import { Studio } from './surfaces/Studio';
import { Simulate } from './surfaces/Simulate';
import { Growth } from './surfaces/Growth';
import { Cash } from './surfaces/Cash';
import { Wins } from './surfaces/Wins';
import { Policy } from './surfaces/Policy';
import { ConsoleView } from './surfaces/Console';
import { Architecture } from './surfaces/Architecture';
import { ModuleSurface } from './surfaces/ModuleSurface';
import { Catalog } from './surfaces/listing/Catalog';
import { SkuListing } from './surfaces/listing/SkuListing';
import { Orders } from './surfaces/fulfilment/Orders';
import { Picking } from './surfaces/fulfilment/Picking';
import { DeliverySpeed } from './surfaces/fulfilment/DeliverySpeed';
import { NdrRto } from './surfaces/fulfilment/NdrRto';
import { Pricing } from './surfaces/pricing/Pricing';
import { Repricing } from './surfaces/pricing/Repricing';
import { Promotions } from './surfaces/pricing/Promotions';
import { Ads } from './surfaces/pricing/Ads';
import { Payments } from './surfaces/finance/Payments';
import { Claims } from './surfaces/finance/Claims';
import { Returns } from './surfaces/finance/Returns';
import { Tax } from './surfaces/finance/Tax';
import { WalletFinancing } from './surfaces/finance/WalletFinancing';
import { Inventory } from './surfaces/inventory/Inventory';
import { Fbf } from './surfaces/inventory/Fbf';
import { Health } from './surfaces/health/Health';
import { Compliance } from './surfaces/health/Compliance';
import { Reviews } from './surfaces/health/Reviews';
import { Onboarding } from './surfaces/platform/Onboarding';
import { Platform } from './surfaces/platform/Platform';
import { Settings } from './surfaces/platform/Settings';
import { Users } from './surfaces/platform/Users';
import { Support } from './surfaces/platform/Support';
import { Brand } from './surfaces/brand/Brand';
import { Bi } from './surfaces/brand/Bi';
import { ApiIntegrations } from './surfaces/brand/ApiIntegrations';
import { Channels } from './surfaces/brand/Channels';
import { Selection } from './surfaces/growth/Selection';
import { SellerPnl } from './surfaces/growth/SellerPnl';
import { Playground } from './surfaces/growth/Playground';
import { Scale } from './surfaces/logistics/Scale';
import { AdAnalytics } from './surfaces/brand/AdAnalytics';
import { CampaignManager } from './surfaces/brand/CampaignManager';
import { Audiences } from './surfaces/brand/Audiences';
import { Brandstore } from './surfaces/brand/Brandstore';
import { BrandWallet } from './surfaces/brand/BrandWallet';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/today" replace />} />
          <Route path="/today" element={<Today />} />
          <Route path="/decisions" element={<Decisions />} />
          <Route path="/studio" element={<Studio />} />
          <Route path="/simulate" element={<Simulate />} />
          <Route path="/growth" element={<Growth />} />
          <Route path="/cash" element={<Cash />} />
          <Route path="/wins" element={<Wins />} />
          <Route path="/policy" element={<Policy />} />
          <Route path="/console" element={<ConsoleView />} />
          <Route path="/architecture" element={<Architecture />} />
          <Route path="/selection" element={<Selection />} />
          <Route path="/playground" element={<Playground />} />
          <Route path="/scale" element={<Scale />} />
          <Route path="/adanalytics" element={<AdAnalytics />} />
          <Route path="/brand/campaigns" element={<CampaignManager />} />
          <Route path="/brand/audiences" element={<Audiences />} />
          <Route path="/brand/store" element={<Brandstore />} />
          <Route path="/brand/wallet" element={<BrandWallet />} />
          <Route path="/pnl" element={<SellerPnl />} />
          <Route path="/m/m03" element={<Catalog />} />
          <Route path="/m/m04" element={<SkuListing />} />
          <Route path="/m/m19" element={<Studio />} />
          <Route path="/m/m06" element={<Orders />} />
          <Route path="/m/m07" element={<Picking />} />
          <Route path="/m/m08" element={<DeliverySpeed />} />
          <Route path="/m/m23" element={<NdrRto />} />
          <Route path="/m/m15" element={<Pricing />} />
          <Route path="/m/m25" element={<Repricing />} />
          <Route path="/m/m14" element={<Promotions />} />
          <Route path="/m/m13" element={<Ads />} />
          <Route path="/m/m09" element={<Returns />} />
          <Route path="/m/m10" element={<Claims />} />
          <Route path="/m/m11" element={<Payments />} />
          <Route path="/m/m22" element={<Tax />} />
          <Route path="/m/m28" element={<WalletFinancing />} />
          <Route path="/m/m05" element={<Inventory />} />
          <Route path="/m/m21" element={<Fbf />} />
          <Route path="/m/m12" element={<Health />} />
          <Route path="/m/m30" element={<Compliance />} />
          <Route path="/m/m24" element={<Reviews />} />
          <Route path="/m/m01" element={<Onboarding />} />
          <Route path="/m/m20" element={<Platform />} />
          <Route path="/m/m16" element={<Settings />} />
          <Route path="/m/m17" element={<Users />} />
          <Route path="/m/m18" element={<Support />} />
          <Route path="/m/m26" element={<Brand />} />
          <Route path="/m/m27" element={<Bi />} />
          <Route path="/m/m29" element={<ApiIntegrations />} />
          <Route path="/m/m31" element={<Channels />} />
          <Route path="/m/:id" element={<ModuleSurface />} />
          <Route path="*" element={<Navigate to="/today" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
