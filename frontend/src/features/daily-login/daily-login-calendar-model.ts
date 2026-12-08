import type { DailyLoginOwnerCalendar, DailyLoginScheduleInput } from '../../api/daily-login';

export function changeDailyLoginReward(calendar: DailyLoginOwnerCalendar, weekday: number, field: 'item_id' | 'quantity' | 'currency_amount', value: string | number | null): DailyLoginOwnerCalendar {
  const existing = calendar.rewards.find((reward) => reward.weekday === weekday);
  const itemId = field === 'item_id' ? value===null?null:String(value) : existing ? existing.item_id : '';
  const itemName = calendar.items.find((item) => item.id === itemId)?.name ?? '';
  const next = existing
    ? { ...existing, [field]: value, item_name: itemName }
    : { weekday, item_id: itemId, item_name: itemName, quantity: field === 'quantity' ? Number(value) : 1, currency_amount: field === 'currency_amount' ? Number(value) : 0 };
  return { ...calendar, rewards: [...calendar.rewards.filter((reward) => reward.weekday !== weekday), next].sort((a, b) => a.weekday - b.weekday) };
}

export function buildDailyLoginSchedule(calendar: DailyLoginOwnerCalendar): DailyLoginScheduleInput | null {
  const rewards = Array.from({ length: 7 }, (_, index) => calendar.rewards.find((reward) => reward.weekday === index + 1))
    .filter((reward): reward is NonNullable<typeof reward> => Boolean(reward))
    .map(({ weekday, item_id, quantity, currency_amount }) => ({ weekday, item_id, quantity, currency_amount: currency_amount ?? 0 }));
  if ((calendar.is_active&&rewards.length!==7)||rewards.some(reward=>!Number.isInteger(reward.quantity)||reward.quantity<0||reward.quantity>1_000_000||!Number.isFinite(reward.currency_amount)||reward.currency_amount<0||reward.currency_amount>9999999999.99||Math.abs(reward.currency_amount*100-Math.round(reward.currency_amount*100))>0.0001||(reward.item_id?reward.quantity<1:reward.item_id!==null||reward.quantity!==0||reward.currency_amount<=0)))return null;
  return {rewards,is_active:calendar.is_active};
}
export function copyDailyLoginReward(calendar:DailyLoginOwnerCalendar,source:number,targets:number[]):DailyLoginOwnerCalendar{
 const reward=calendar.rewards.find(day=>day.weekday===source);if(!reward)return calendar;
 const destinations=new Set(targets.filter(day=>Number.isInteger(day)&&day>=1&&day<=7&&day!==source));
 return {...calendar,rewards:[...calendar.rewards.filter(day=>!destinations.has(day.weekday)),...[...destinations].map(weekday=>({...reward,weekday}))].sort((a,b)=>a.weekday-b.weekday)};
}
