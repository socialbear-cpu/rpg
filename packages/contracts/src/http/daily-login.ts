
export interface DailyLoginSystem {
  id: string;
  name: string;
  description?: string | null;
  currency_name?: string;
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
  currency_amount?: number;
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

export interface DailyLoginTodayState {
  claimed_character_ids?: string[];
  status: 'available' | 'already_claimed' | 'calendar_unavailable' | 'system_unavailable' | 'unauthorized';
  weekday?: number;
  local_date?: string;
  timezone?: string;
  reward?: DailyLoginReward | null;
  claim?: DailyLoginClaim | null;
}

export interface DailyLoginSystemView {
  system: DailyLoginSystem;
  is_owner: boolean;
  can_manage: boolean;
  characters: DailyLoginCharacter[];
  today: DailyLoginTodayState | null;
}

export interface DailyLoginOwnerCalendar {
  system: DailyLoginSystem;
  is_active: boolean;
  items: { id: string; name: string }[];
  rewards: DailyLoginReward[];
}

export interface DailyLoginScheduleInput {
  rewards: { weekday: number; item_id: string | null; quantity: number; currency_amount?: number }[];
  is_active: boolean;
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
  currency_awarded?: number;
  currency_name?: string;
}
