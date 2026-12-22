'use client';

import { StoreCatalog } from './store-catalog';
import { StoreOffers, StoreEconomy } from './store-economy';
import { StorefrontAdministration } from './storefront-administration';
import type { StoreTopic } from '../system-management/management-sections';

export function StoreManagement({ systemId, area = 'catalog' }: { systemId: string; area?: StoreTopic }) {
  const sections = {
    catalog: StoreCatalog, offers: StoreOffers, economy: StoreEconomy, storefronts: StorefrontAdministration,
  };
  const Section = sections[area];
  return <div className="admin-form">
    <Section key={systemId + '-' + area} systemId={systemId} />
  </div>;
}
