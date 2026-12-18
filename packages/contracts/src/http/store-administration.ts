import type { ItemEquipmentConfiguration } from './equipment.js';
import type { ItemRules } from './item-rules.js';

export interface StoreTaxonomy {id:string;kind:'category'|'rarity';name:string;is_active:boolean}
export interface StoreCatalogItem {id:string;name:string;description:string|null;item_type:string;image_url:string|null;image_path:string|null;category_id:string|null;rarity_id:string|null;status:'active'|'archived';revision:number;equipment?:ItemEquipmentConfiguration;item_rules?:ItemRules|undefined}
export interface StoreCatalogInput {name:string;description:string|null;item_type:'consumable'|'equipment'|'misc';image_url:string|null;image_path:string|null;category_id:string|null;rarity_id:string|null;expected_revision:number;equipment?:ItemEquipmentConfiguration|null|undefined;item_rules?:ItemRules|null|undefined}
export interface StoreCatalogPage {items:StoreCatalogItem[];taxonomy:StoreTaxonomy[];total:number;page:number;page_size:number}
export interface StoreCatalogQuery {query?:string;category_id?:string;rarity_id?:string;status?:'active'|'archived';page?:number;page_size?:number;sort?:'name'|'newest'}
export interface StoreAdministrativeOffer {id:string;item_id:string;item_name:string;price:number;is_available:boolean;stock_remaining:number|null;promotional_price:number|null;promotion_starts_at:string|null;promotion_ends_at:string|null;revision:number}
export interface StoreOfferAdministrationInput {price:number;is_available:boolean;stock_remaining:number|null;promotional_price:number|null;promotion_starts_at:string|null;promotion_ends_at:string|null;expected_revision:number}
export interface StoreTransactions {transactions:Array<{id:string;occurred_at:string;type:string;character_id:string|null;character_name:string|null;currency_name_snapshot:string|null;amount:number|null;item_name:string|null;quantity:number|null;previous_stock?:number|null;next_stock?:number|null}>;total:number;page:number;page_size:number}
export interface StoreAdministrationMutation {status:'ok';item_id?:string}
