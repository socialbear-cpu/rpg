'use client';

import { useState } from 'react';
import { StoreCatalog } from './store-catalog';
import { StoreOffers, StoreEconomy } from './store-economy';
import { StorefrontAdministration } from './storefront-administration';
import { useManagementDrafts } from '../system-management/management-drafts-provider';

const areas = [
  ['catalog', 'Catálogo'], ['offers', 'Ofertas'], ['economy', 'Economia'], ['storefronts', 'Lojas da campanha'],
] as const;

export function StoreManagement({ systemId }: { systemId: string }) {
  const [area, setArea] = useState<(typeof areas)[number][0]>('catalog');
  const drafts = useManagementDrafts();
  const sections = {
    catalog: StoreCatalog, offers: StoreOffers, economy: StoreEconomy, storefronts: StorefrontAdministration,
  };
  const Section = sections[area];
  return <div className="admin-form">
    <nav className="admin-toolbar" aria-label="Áreas da loja">
      {areas.map(([id, label]) => <button type="button" key={id} aria-pressed={area === id} onClick={() => {
        if (area === id) return;
        if (drafts) drafts.requestNavigation(() => setArea(id));
        else setArea(id);
      }}>{label}</button>)}
    </nav>
    <Section key={systemId + '-' + area} systemId={systemId} />
  </div>;
}
