import { describe, expect, it } from 'vitest';
import type { DailyLoginOwnerCalendar } from '../src/api';
import { buildDailyLoginSchedule, changeDailyLoginReward, copyDailyLoginReward } from '../src/features/daily-login/daily-login-calendar-model';

function calendar(): DailyLoginOwnerCalendar {
  return {
    system: { id: 'system', name: 'Sistema', is_active: true, daily_login_timezone: 'America/Sao_Paulo', daily_login_rewards_enabled: true },
    is_active: false,
    items: [{ id: 'item', name: 'Poção' }, { id: 'other', name: 'Espada' }],
    rewards: Array.from({ length: 7 }, (_, index) => ({ weekday: index + 1, item_id: 'item', item_name: 'Poção', quantity: 1 })),
  };
}

describe('daily calendar reward editing', () => {
  it('changes the catalog item without mutating the calendar or other days', () => {
    const original = calendar();
    const before = structuredClone(original);
    Object.freeze(original);
    Object.freeze(original.rewards);
    original.rewards.forEach(Object.freeze);
    const updated = changeDailyLoginReward(original, 3, 'item_id', 'other');
    expect(updated.rewards[2]).toEqual({ weekday: 3, item_id: 'other', item_name: 'Espada', quantity: 1 });
    expect(updated.rewards.filter(reward => reward.weekday !== 3)).toEqual(before.rewards.filter(reward => reward.weekday !== 3));
    expect(updated.system).toBe(original.system);
    expect(updated.items).toBe(original.items);
    expect(updated.is_active).toBe(false);
    expect(original).toEqual(before);
  });

  it('updates quantity and currency while preserving the other values', () => {
    const original = calendar();
    const quantity = changeDailyLoginReward(original, 2, 'quantity', 8);
    const currency = changeDailyLoginReward(quantity, 2, 'currency_amount', 2.5);
    expect(currency.rewards[1]).toEqual({ weekday: 2, item_id: 'item', item_name: 'Poção', quantity: 8, currency_amount: 2.5 });
    expect(original.rewards[1].quantity).toBe(1);
    expect(quantity.rewards[1].currency_amount).toBeUndefined();
  });

  it.each([
    { field: 'item_id' as const, value: 'other', expected: { item_id: 'other', item_name: 'Espada', quantity: 1, currency_amount: 0 } },
    { field: 'quantity' as const, value: 4, expected: { item_id: '', item_name: '', quantity: 4, currency_amount: 0 } },
    { field: 'currency_amount' as const, value: 2.5, expected: { item_id: '', item_name: '', quantity: 1, currency_amount: 2.5 } },
  ])('creates a missing day for $field with the current defaults', ({ field, value, expected }) => {
    const original = calendar();
    original.rewards = [original.rewards[6], original.rewards[0]];
    const updated = changeDailyLoginReward(original, 4, field, value);
    expect(updated.rewards.map(reward => reward.weekday)).toEqual([1, 4, 7]);
    expect(updated.rewards[1]).toEqual({ weekday: 4, ...expected });
    expect(original.rewards.map(reward => reward.weekday)).toEqual([7, 1]);
  });

  it('keeps an unknown item as a draft and clears its display name', () => {
    expect(changeDailyLoginReward(calendar(), 1, 'item_id', 'missing').rewards[0])
      .toEqual({ weekday: 1, item_id: 'missing', item_name: '', quantity: 1 });
  });
});

describe('daily calendar submission', () => {
  it('builds a money-only week and copies a day without mutating source or weekday',()=>{
    const original=calendar();original.rewards=original.rewards.map(day=>({...day,item_id:null,item_name:'',quantity:0,currency_amount:5}));
    expect(buildDailyLoginSchedule(original)?.rewards).toHaveLength(7);
    const copied=copyDailyLoginReward({...original,rewards:[{...original.rewards[0]!,currency_amount:8}]},1,[2,3]);
    expect(copied.rewards.map(day=>[day.weekday,day.currency_amount])).toEqual([[1,8],[2,8],[3,8]]);
    expect(original.rewards[1]?.currency_amount).toBe(5);
  });
  it('saves an incomplete inactive draft but refuses activating it',()=>{
    const draft={...calendar(),rewards:[]};
    expect(buildDailyLoginSchedule(draft)?.rewards).toEqual([]);
    expect(buildDailyLoginSchedule({...draft,is_active:true})).toBeNull();
  });
  it('orders all seven days and sends only payload fields with currency defaulting to zero', () => {
    const original = calendar();
    original.rewards.reverse();
    const before = structuredClone(original);
    const schedule = buildDailyLoginSchedule(original);
    expect(schedule?.is_active).toBe(false);
    expect(schedule?.rewards.map(reward => reward.weekday)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(schedule?.rewards[0]).toEqual({ weekday: 1, item_id: 'item', quantity: 1, currency_amount: 0 });
    expect(original).toEqual(before);
    schedule!.rewards[0].quantity = 9;
    expect(original.rewards.find(reward => reward.weekday === 1)?.quantity).toBe(1);
  });

  it('rejects an incomplete week and an empty item', () => {
    const original = calendar();
    original.is_active=true;
    original.rewards.pop();
    expect(buildDailyLoginSchedule(original)).toBeNull();
    const emptyItem = calendar();
    emptyItem.rewards[0].item_id = '';
    expect(buildDailyLoginSchedule(emptyItem)).toBeNull();
  });

  it.each([0, -1, 1.5, 1_000_001, NaN, Infinity])('rejects invalid quantity %s', quantity => {
    const original = calendar();
    original.rewards[0].quantity = quantity;
    expect(buildDailyLoginSchedule(original)).toBeNull();
  });

  it.each([1, 1_000_000])('accepts quantity boundary %s', quantity => {
    const original = calendar();
    original.rewards[0].quantity = quantity;
    expect(buildDailyLoginSchedule(original)?.rewards[0].quantity).toBe(quantity);
  });

  it.each([-0.01, 10_000_000_000, NaN, Infinity, -Infinity, 1.001, 1.2300011])('rejects invalid currency %s', currency_amount => {
    const original = calendar();
    original.rewards[0].currency_amount = currency_amount;
    expect(buildDailyLoginSchedule(original)).toBeNull();
  });

  it.each([0, 0.01, 1.23, 9_999_999_999.99, 1.2300009])('accepts currency %s without changing its precision', currency_amount => {
    const original = calendar();
    original.rewards[0].currency_amount = currency_amount;
    expect(buildDailyLoginSchedule(original)?.rewards[0].currency_amount).toBe(currency_amount);
  });

  it('preserves first-match selection per weekday without adding catalog or UUID checks', () => {
    const original = calendar();
    original.is_active = true;
    original.rewards.unshift({ weekday: 1, item_id: 'not-in-catalog', item_name: '', quantity: 2 });
    original.rewards.push({ weekday: 8, item_id: '', item_name: '', quantity: 0 });
    const schedule = buildDailyLoginSchedule(original);
    expect(schedule?.is_active).toBe(true);
    expect(schedule?.rewards).toHaveLength(7);
    expect(schedule?.rewards[0]).toEqual({ weekday: 1, item_id: 'not-in-catalog', quantity: 2, currency_amount: 0 });
  });
});
