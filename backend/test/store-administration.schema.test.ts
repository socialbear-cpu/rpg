import {it,expect} from 'vitest';
import {storeCatalogInputSchema,storeOfferAdministrationInputSchema,storeCatalogQuerySchema} from '@rpg/contracts/store-administration';
const item={name:'Poção',description:null,item_type:'consumable',image_url:null,image_path:null,category_id:null,rarity_id:null,expected_revision:1};
it('validates complete catalog edits and prevents cross-domain injected fields',()=>{
 expect(storeCatalogInputSchema.safeParse(item).success).toBe(true);
 expect(storeCatalogInputSchema.safeParse({...item,balance:100}).success).toBe(false);
 expect(storeCatalogInputSchema.safeParse({...item,expected_revision:0}).success).toBe(false);
 expect(storeCatalogQuerySchema.safeParse({page:0}).success).toBe(false);
});
it('accepts typed item properties and rejects contradictory or misplaced consumption rules', () => {
 const item_rules = {
   properties: { weight: 0.5, capacity: 2, durability: 3, uses: 1, custom: { material: 'madeira', bound: false, scale: -2 } },
   consumable: { recover: { resource_key: 'energy', amount: 4 }, apply_conditions: ['focus'], remove_conditions: ['fatigue'],
     action_key: 'drink', grant_ability: { key: 'brew', duration_minutes: 10 } },
 };
 expect(storeCatalogInputSchema.parse({ ...item, item_rules }).item_rules).toEqual(item_rules);
 const unicodeProperties = { custom: { label: '✨🧪'.repeat(250) } };
 expect(storeCatalogInputSchema.safeParse({ ...item, item_rules: { properties: unicodeProperties } }).success).toBe(true);
 expect(storeCatalogInputSchema.safeParse({ ...item, item_type: 'misc', item_rules }).success).toBe(false);
 for (const invalid of [
   { ...item_rules, properties: { custom: { data: ['nested'] } } },
   { ...item_rules, properties: { durability: 2.5 } },
   { ...item_rules, properties: { custom: { label: '🧪'.repeat(501) } } },
   { ...item_rules, consumable: { apply_conditions: ['focus'], remove_conditions: ['focus'] } },
   { ...item_rules, consumable: {} },
 ]) expect(storeCatalogInputSchema.safeParse({ ...item, item_rules: invalid }).success).toBe(false);
});
it('validates finite or unlimited stock, promotion windows and decimal prices',()=>{
 const offer={price:10,is_available:true,stock_remaining:null,promotional_price:null,promotion_starts_at:null,promotion_ends_at:null,expected_revision:1};
 expect(storeOfferAdministrationInputSchema.safeParse(offer).success).toBe(true);
 expect(storeOfferAdministrationInputSchema.safeParse({...offer,stock_remaining:-1}).success).toBe(false);
 expect(storeOfferAdministrationInputSchema.safeParse({...offer,price:0.001}).success).toBe(false);
 expect(storeOfferAdministrationInputSchema.safeParse({...offer,promotional_price:5,promotion_starts_at:'2026-12-08T12:00:00Z',promotion_ends_at:'2026-12-07T12:00:00Z'}).success).toBe(false);
});
