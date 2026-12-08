import { z } from 'zod';
export const storeMoneySchema = z.number().finite().min(0).max(9_999_999_999.99).multipleOf(0.01);
export const storeOfferSchema = z.strictObject({
  store_product_id: z.uuid().optional(),
  item_id: z.uuid(),
  price: storeMoneySchema,
  is_available: z.boolean(),
});
export const storeScheduleSchema = z.strictObject({
  currency_name: z.string().trim().min(1).max(80),
  offers: z.array(storeOfferSchema).refine((offers) => {
    const ids = offers.flatMap((offer) => offer.store_product_id ? [offer.store_product_id] : []);
    return new Set(ids).size === ids.length;
  }, 'Listing IDs must be unique'),
});
export const storeCurrencyFieldSchema = z.union([
  z.strictObject({ currency_name: z.string().trim().min(1).max(80) }),
  z.strictObject({ currency_image_url: z.string().trim().min(1).max(2048).url().refine((value) => {
    try { return new URL(value).protocol === 'https:'; } catch { return false; }
  }, 'Currency image URL must use HTTPS').nullable() }),
]);
export const storeOfferFieldSchema = z.union([
  z.strictObject({ price: storeMoneySchema }),
  z.strictObject({ is_available: z.boolean() }),
]);
export const storeOfferFieldResultSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('updated'), store_product_id: z.uuid(), item_id: z.uuid(), item_name: z.string(), price: storeMoneySchema, is_available: z.boolean() }),
  z.strictObject({ status: z.enum(['unauthorized', 'invalid_store', 'not_owner', 'invalid_field', 'invalid_value', 'invalid_item', 'offer_not_found']) }),
]);
export const storeItemCreateSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).nullable().optional(),
  item_type: z.enum(['consumable', 'equipment', 'misc']),
  image_url: z.string().trim().min(1).max(2048).url().refine((value) => {
    try { return new URL(value).protocol === 'https:'; } catch { return false; }
  }, 'Image URL must use HTTPS').nullable().optional(),
});
export const storeItemSchema = z.strictObject({
  id: z.uuid(), name: z.string(), description: z.string().nullable(), item_type: z.string(), image_url: z.string().nullable(),
});
export const storePurchaseSchema = z.strictObject({
  character_id: z.uuid(), store_product_id: z.uuid(), quantity: z.number().int().min(1).max(1_000_000),idempotency_key:z.uuid().optional(),expected_unit_price:storeMoneySchema.optional(),
});
export const storeCharacterQuerySchema = z.strictObject({ character_id: z.uuid() });
export const storeParamsSchema = z.strictObject({ systemId: z.uuid() });
export const storeOfferParamsSchema = z.strictObject({ systemId: z.uuid(), itemId: z.uuid() });
export type StoreSchedule = z.infer<typeof storeScheduleSchema>;
export type StoreCurrencyField = z.infer<typeof storeCurrencyFieldSchema>;
export type StoreOfferField = z.infer<typeof storeOfferFieldSchema>;
export type StoreItemCreate = z.infer<typeof storeItemCreateSchema>;
export type StorePurchase = z.infer<typeof storePurchaseSchema>;
const failureStatus = z.enum(['unauthorized', 'invalid_quantity', 'invalid_character', 'system_unavailable', 'offer_unavailable', 'system_mismatch', 'insufficient_funds','idempotency_conflict','price_changed']);
export const storePurchaseResultSchema = z.union([
  z.strictObject({ status: z.literal('purchased'), balance: z.number().nonnegative(), purchase_id: z.uuid(), item_id: z.uuid(), item_name: z.string(), quantity: z.number().int().positive(), amount_charged: storeMoneySchema, currency_name: z.string() }),
  z.strictObject({ status: failureStatus, balance: z.number().nonnegative().optional() }),
]);
