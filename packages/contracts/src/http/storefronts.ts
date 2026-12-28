export interface StorefrontInput {
  id: string | null;
  name: string;
  description: string;
  merchant?: string | null;
  location_id: string | null;
  access: 'members' | 'staff';
  active: boolean;
  expected_revision: number;
}

export interface StorefrontOfferInput {
  id: string | null;
  store_id: string;
  item_id: string | null;
  service_name: string | null;
  service_description: string | null;
  currency_id: string;
  price: string;
  stock: number | null;
  active: boolean;
  promotion_price: string | null;
  promotion_start: string | null;
  promotion_end: string | null;
  expected_revision: number;
}

export interface StorefrontPurchaseInput {
  offer_id: string;
  request_id: string;
  quantity: number;
  expected_revision: number;
  expected_unit_price: string;
  currency_id: string;
}

export interface Storefront {
  id: string;
  name: string;
  description: string;
  merchant?: string | null;
  location_id: string | null;
  location_name: string | null;
  access: 'members' | 'staff';
  active: boolean;
  revision: number;
}

export interface StorefrontOffer {
  id: string;
  store_id: string;
  item_id: string | null;
  name: string;
  description: string;
  currency_id: string;
  currency_name: string;
  price: string;
  unit_price: string;
  stock: number | null;
  active: boolean;
  promotion_price: string | null;
  promotion_start: string | null;
  promotion_end: string | null;
  revision: number;
  balance: string | null;
}

export interface StorefrontOrder {
  id: string;
  purchased_at: string;
  store_name: string;
  offer_name: string;
  service_description: string | null;
  currency_name: string;
  quantity: number;
  amount: string;
  character_name: string;
}

export interface StorefrontPage {
  status: 'ok';
  stores: Storefront[];
  offers: StorefrontOffer[];
  orders: StorefrontOrder[];
  has_more: boolean;
  items: { id: string; name: string }[];
  locations: { id: string; name: string }[];
  currencies: { id: string; name: string; active: boolean }[];
}

export interface StorefrontMutation {
  status: 'ok';
  id: string;
  revision: number;
}

export interface StorefrontReceipt {
  status: 'purchased';
  purchase_id: string;
  name: string;
  item_id: string | null;
  currency_name: string;
  quantity: number;
  amount: string;
  balance: string;
}
