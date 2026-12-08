import { z } from 'zod';
import { storeMoneySchema } from './store.js';

export const dailyLoginClaimSchema = z.strictObject({
  character_id: z.uuid(),
});

export const dailyLoginRewardSchema = z.strictObject({
 currency_amount:storeMoneySchema.default(0),weekday:z.number().int().min(1).max(7),item_id:z.uuid().nullable(),quantity:z.number().int().min(0).max(1_000_000),
}).refine(reward=>reward.item_id!==null?reward.quantity>=1:reward.quantity===0&&reward.currency_amount>0,'Configure item ou moeda positiva.');
export const dailyLoginScheduleSchema=z.strictObject({rewards:z.array(dailyLoginRewardSchema).max(7).refine(rewards=>new Set(rewards.map(r=>r.weekday)).size===rewards.length,'Dias repetidos.'),is_active:z.boolean()}).refine(calendar=>!calendar.is_active||calendar.rewards.length===7,'Ativação exige sete dias completos.');
export type DailyLoginClaimInput=z.infer<typeof dailyLoginClaimSchema>;
export type DailyLoginScheduleInput=z.infer<typeof dailyLoginScheduleSchema>;

export interface DailyLoginSystem {
  id: string;
  name: string;
  description?: string | null;
  currency_name: string;
  is_active: boolean;
  daily_login_timezone: string;
  daily_login_rewards_enabled: boolean;
}

export interface DailyLoginCharacter {
  id: string;
  character_name: string;
  game_system_id: string;
}

export interface DailyLoginReward {
  currency_amount: number;
  weekday: number;
  item_id: string | null;
  item_name: string | null;
  quantity: number;
}

export interface DailyLoginClaim {
  id: string;
  character_id: string;
  item_id: string | null;
  item_name_snapshot: string | null;
  quantity: number;
  weekday: number;
  local_claim_date: string;
  claimed_at: string;
}

export interface DailyLoginClaimResult {
  status: 'claimed' | 'already_claimed' | 'invalid_character' | 'calendar_unavailable' | 'system_unavailable' | 'unauthorized';
  claim_id?: string;
  game_system_id?: string;
  character_id?: string;
  item_id?: string | null;
  item_name?: string | null;
  quantity?: number;
  weekday?: number;
  local_claim_date?: string;
  timezone?: string;
  xp_awarded: number;
  currency_awarded: number;
  currency_name: string;
}

export interface DailyLoginTodayState {
  claimed_character_ids?: string[];
  status: 'available' | 'already_claimed' | 'calendar_unavailable' | 'system_unavailable' | 'unauthorized';
  weekday?: number;
  local_date?: string;
  timezone?: string;
  reward?: DailyLoginReward | null;
  claim?: DailyLoginClaim | null;
}

export interface DailyLoginSystemState {
  system: DailyLoginSystem;
  characters: DailyLoginCharacter[];
  today: DailyLoginTodayState;
}
