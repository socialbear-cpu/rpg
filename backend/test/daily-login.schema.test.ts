import { describe, expect, it } from 'vitest';
import { dailyLoginClaimSchema, dailyLoginScheduleSchema } from '../src/modules/daily-login/daily-login.schema.js';

const systemItemId = '40000000-0000-4000-8000-000000000001';
const schedule = Array.from({ length: 7 }, (_, index) => ({
  weekday: index + 1,
  item_id: systemItemId,
  quantity: index + 1,
}));

describe('daily login claim schema', () => {
  it('accepts a character UUID and rejects account or date overrides', () => {
    expect(dailyLoginClaimSchema.parse({ character_id: '50000000-0000-4000-8000-000000000001' }))
      .toEqual({ character_id: '50000000-0000-4000-8000-000000000001' });
    expect(dailyLoginClaimSchema.safeParse({
      character_id: '50000000-0000-4000-8000-000000000001',
      user_id: '20000000-0000-4000-8000-000000000002',
      local_claim_date: '2026-11-10',
    }).success).toBe(false);
  });
});

describe('daily login schedule schema', () => {
  it('accepts money without an item and incomplete inactive drafts',()=>{
    const money=schedule.map(day=>({...day,item_id:null,quantity:0,currency_amount:5}));
    expect(dailyLoginScheduleSchema.safeParse({rewards:money,is_active:true}).success).toBe(true);
    expect(dailyLoginScheduleSchema.safeParse({rewards:[],is_active:false}).success).toBe(true);
    expect(dailyLoginScheduleSchema.safeParse({rewards:[],is_active:true}).success).toBe(false);
    expect(dailyLoginScheduleSchema.safeParse({rewards:money.map(day=>({...day,currency_amount:0})),is_active:true}).success).toBe(false);
  });
  it('accepts exactly seven unique weekdays with existing-item IDs and positive quantities', () => {
    expect(dailyLoginScheduleSchema.parse({ rewards: schedule, is_active: true }))
      .toEqual({ rewards: schedule.map((r) => ({ ...r, currency_amount: 0 })), is_active: true });
  });

  it('rejects duplicate weekdays, invalid item IDs, and quantities outside the supported range', () => {
    expect(dailyLoginScheduleSchema.safeParse({
      rewards: [{ ...schedule[0] }, { ...schedule[0] }, ...schedule.slice(2)],
      is_active: true,
    }).success).toBe(false);
    expect(dailyLoginScheduleSchema.safeParse({
      rewards: schedule.map((reward, index) => index === 0 ? { ...reward, item_id: 'not-a-uuid' } : reward),
      is_active: true,
    }).success).toBe(false);
    expect(dailyLoginScheduleSchema.safeParse({
      rewards: schedule.map((reward, index) => index === 0 ? { ...reward, quantity: 0 } : reward),
      is_active: true,
    }).success).toBe(false);
    expect(dailyLoginScheduleSchema.safeParse({
      rewards: schedule.map((reward, index) => index === 0 ? { ...reward, quantity: 1_000_001 } : reward),
      is_active: true,
    }).success).toBe(false);
  });

  it('rejects extra schedule fields instead of trusting client authorization data', () => {
    expect(dailyLoginScheduleSchema.safeParse({ rewards: schedule, is_active: true, owner_user_id: '20000000-0000-4000-8000-000000000001' }).success)
      .toBe(false);
  });
});

it('defaults missing currency amounts to zero and accepts positive two-decimal amounts', () => {
  const parsed = dailyLoginScheduleSchema.parse({ rewards: schedule, is_active: true });
  expect(parsed.rewards.every((reward) => reward.currency_amount === 0)).toBe(true);
  expect(dailyLoginScheduleSchema.safeParse({ rewards: schedule.map((r) => ({ ...r, currency_amount: 12.5 })), is_active: true }).success).toBe(true);
});
it.each([-1, 0.001, 10_000_000_000])('rejects unsupported daily currency %s', (currency_amount) => {
  expect(dailyLoginScheduleSchema.safeParse({ rewards: schedule.map((r) => ({ ...r, currency_amount })), is_active: true }).success).toBe(false);
});
