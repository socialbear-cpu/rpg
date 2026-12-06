import type { DailyLoginSystem, DailyLoginCharacter, DailyLoginReward, DailyLoginClaim, DailyLoginTodayState, DailyLoginSystemView, DailyLoginOwnerCalendar, DailyLoginScheduleInput, DailyLoginClaimResult } from '@rpg/contracts/http/daily-login';
export type { DailyLoginSystem, DailyLoginCharacter, DailyLoginReward, DailyLoginClaim, DailyLoginTodayState, DailyLoginSystemView, DailyLoginOwnerCalendar, DailyLoginScheduleInput, DailyLoginClaimResult };
import { authenticatedRequest, jsonRequest } from './client';

export function takeDailyLoginPopup(systemId: string) {
  return authenticatedRequest<{ show: boolean; systems: DailyLoginSystemView[] }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/daily-login/popup`, { method: 'POST' },
  );
}

export function getMyDailyLoginSystems() {
  return authenticatedRequest<DailyLoginSystemView[]>('/api/v1/me/daily-login/systems');
}

export function getDailyLoginSystem(systemId: string) {
  return authenticatedRequest<DailyLoginSystemView>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/daily-login/rewards`,
  );
}

export function claimDailyLoginReward(systemId: string, characterId: string) {
  return jsonRequest<DailyLoginClaimResult>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/daily-login/claims`,
    'POST', { character_id: characterId },
  );
}

export function getOwnerDailyLoginCalendar(systemId: string) {
  return authenticatedRequest<DailyLoginOwnerCalendar>(
    `/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/daily-login/rewards`,
  );
}

export function saveOwnerDailyLoginCalendar(systemId: string, schedule: DailyLoginScheduleInput) {
  return jsonRequest<{ status: string }>(
    `/api/v1/owner/game-systems/${encodeURIComponent(systemId)}/daily-login/rewards`,
    'PUT', schedule,
  );
}
