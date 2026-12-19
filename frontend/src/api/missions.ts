import type { MissionPage, MissionSaveInput, MissionSaveResult, MissionRewardSaveInput, MissionTransition } from '@rpg/contracts/http/missions';
import { authenticatedRequest, jsonRequest } from './client';

const owner = (id: string) => '/api/v1/owner/game-systems/' + encodeURIComponent(id) + '/missions';
const player = (id: string, character: string) => '/api/v1/game-systems/' + encodeURIComponent(id)
  + '/characters/' + encodeURIComponent(character) + '/missions';

export function readManagedMissions(system: string) {
  return authenticatedRequest<MissionPage>(owner(system));
}

export function readCharacterMissions(system: string, character: string) {
  return authenticatedRequest<MissionPage>(player(system, character));
}

export function saveMission(system: string, input: MissionSaveInput) {
  return jsonRequest<MissionSaveResult>(owner(system), 'PUT', input);
}

export function acceptMission(system: string, character: string, mission: string) {
  return jsonRequest<MissionTransition>(player(system, character) + '/' + encodeURIComponent(mission) + '/accept', 'POST', {});
}

export function transitionMission(system: string, mission: string, input: { action: 'assign'; character_id: string }
  | { action: 'complete' | 'fail' | 'cancel'; run_id: string; expected_revision: number }) {
  return jsonRequest<MissionTransition>(owner(system) + '/' + encodeURIComponent(mission) + '/transitions', 'POST', input);
}

export function saveMissionRewards(system: string, mission: string, input: MissionRewardSaveInput) {
  return jsonRequest<MissionSaveResult>(owner(system) + '/' + encodeURIComponent(mission) + '/rewards', 'PUT', input);
}
