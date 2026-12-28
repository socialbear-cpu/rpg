import type { EventRewardPlan } from '../event-rewards.js';

export type MissionCompletionMode = 'approval' | 'automatic';

export interface MissionRewardPlan extends EventRewardPlan {
  ability_key: string | null;
}

export interface MissionRewardSaveInput {
  completion_mode: MissionCompletionMode;
  expected_revision: number;
  plan: MissionRewardPlan;
}

export interface MissionRewardSnapshot extends MissionRewardPlan {
  item_name: string | null;
  currency_name: string;
  xp_name: string | null;
  xp_type: 'daily_login' | 'mission' | 'fight' | 'custom' | null;
  xp_amount: number;
  ability_name: string | null;
}

export interface MissionRewardGrant {
  id: string;
  character_id: string;
  character_name: string;
  snapshot: MissionRewardSnapshot;
  granted_at: string;
}

export type MissionKind = 'main' | 'side' | 'daily' | 'weekly' | 'recurring' | 'narrative';
export type MissionState = 'accepted' | 'in_progress' | 'awaiting_review' | 'completed' | 'failed' | 'cancelled' | 'expired';

export interface MissionObjective {
  title: string;
  source: 'action' | 'rule_event' | 'attendance';
  key: string;
  required: number;
  targeted: boolean;
}

export interface MissionDefinition {
  title: string;
  description: string;
  kind: MissionKind;
  participation: 'individual' | 'collective';
  visibility: 'members' | 'assigned';
  active: boolean;
  deadline: string | null;
  image_url: string | null;
  location_id: string | null;
  require_locality?: boolean;
  session_id?: string | null;
  npc_id: string | null;
  minimum_level: number | null;
  dependencies: string[];
  objectives: MissionObjective[];
}

export interface Mission extends MissionDefinition {
  id: string;
  revision: number;
  location_name: string | null;
  session_name?: string | null;
  npc_name: string | null;
  completion_mode: MissionCompletionMode;
  reward_plan: MissionRewardPlan | null;
}

export interface MissionSaveInput extends MissionDefinition {
  id: string | null;
  expected_revision: number;
}

export interface MissionOption {
  id: string;
  name: string;
}

export interface MissionRun {
  id: string;
  mission_id: string;
  state: MissionState;
  revision: number;
  deadline: string | null;
  accepted_at: string;
  period: string | null;
  participants: MissionOption[];
  completion_mode: MissionCompletionMode;
  reward_snapshot: MissionRewardSnapshot | null;
  reward_blocked: boolean;
  reward_grants: MissionRewardGrant[];
  objectives: (MissionObjective & { progress: number })[];
}

export interface MissionPage {
  status: 'ok';
  missions: Mission[];
  runs: MissionRun[];
  options: {
    characters?: MissionOption[];
    locations?: MissionOption[];
    npcs?: MissionOption[];
    events?: MissionOption[];
    sessions?: MissionOption[];
    actions?: { key: string; label: string | null; targeted: boolean }[];
    rule_events?: { key: string; label: string | null }[];
    reward_abilities?: { key: string; label: string }[];
  };
}

export interface MissionSaveResult {
  status: 'ok';
  id: string;
  revision: number;
}

export interface MissionTransition {
  status: 'ok';
  run_id: string;
  revision: number;
  state: MissionState;
}
