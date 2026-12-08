import {it,expect} from 'vitest';
import {storeCatalogInputSchema,storeOfferAdministrationInputSchema,storeCatalogQuerySchema} from '@rpg/contracts/store-administration';
const item={name:'Poção',description:null,item_type:'consumable',image_url:null,image_path:null,category_id:null,rarity_id:null,expected_revision:1};
it('validates complete catalog edits and prevents cross-domain injected fields',()=>{
 expect(storeCatalogInputSchema.safeParse(item).success).toBe(true);
 expect(storeCatalogInputSchema.safeParse({...item,balance:100}).success).toBe(false);
 expect(storeCatalogInputSchema.safeParse({...item,expected_revision:0}).success).toBe(false);
 expect(storeCatalogQuerySchema.safeParse({page:0}).success).toBe(false);
});
it('validates finite or unlimited stock, promotion windows and decimal prices',()=>{
 const offer={price:10,is_available:true,stock_remaining:null,promotional_price:null,promotion_starts_at:null,promotion_ends_at:null,expected_revision:1};
 expect(storeOfferAdministrationInputSchema.safeParse(offer).success).toBe(true);
 expect(storeOfferAdministrationInputSchema.safeParse({...offer,stock_remaining:-1}).success).toBe(false);
 expect(storeOfferAdministrationInputSchema.safeParse({...offer,price:0.001}).success).toBe(false);
 expect(storeOfferAdministrationInputSchema.safeParse({...offer,promotional_price:5,promotion_starts_at:'2026-12-08T12:00:00Z',promotion_ends_at:'2026-12-07T12:00:00Z'}).success).toBe(false);
});
