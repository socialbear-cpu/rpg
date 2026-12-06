
export interface StoreOffer {
  store_product_id?: string;
  item_id: string;
  item_name: string;
  item_description?: string | null;
  item_image_url?: string | null;
  item_type?: 'consumable' | 'equipment' | 'misc' | string;
  price: number;
  is_available: boolean;
}

export interface OwnerStore {
  currency_name: string;
  currency_image_url?: string | null;
  items: StoreItem[];
  offers: StoreOffer[];
}

export type StoreCurrencyFieldUpdate = { currency_name: string } | { currency_image_url: string | null };

export type StoreOfferFieldUpdate = { price: number } | { is_available: boolean };

export interface StoreItem {
  id: string;
  name: string;
  description?: string | null;
  image_url?: string | null;
  item_type?: 'consumable' | 'equipment' | 'misc' | string;
}

export interface CharacterStore {
  currency_name: string;
  character_id: string;
  balance: number;
  offers: StoreOffer[];
}

export interface StoreSettingsInput {
  currency_name: string;
  offers: { store_product_id?: string; item_id: string; price: number; is_available: boolean }[];
}

export interface CreateStoreItemInput {
  name: string;
  description?: string | null;
  item_type: 'consumable' | 'equipment' | 'misc';
  image_url?: string | null;
}

export interface StorePurchaseResult {
  status: 'purchased'; balance: number; purchase_id: string; item_id: string;
  item_name: string; quantity: number; amount_charged: number; currency_name: string;
}
