import { authenticatedRequest, jsonRequest } from './client';
import type { Profile, ProfilePatchInput as ProfilePatch } from '@rpg/contracts/profile';

export type { Profile, ProfilePatchInput as ProfilePatch } from '@rpg/contracts/profile';

export function getMyProfile() {
  return authenticatedRequest<Profile>('/api/v1/me/profile');
}

export function updateMyProfile(patch: ProfilePatch) {
  return jsonRequest<Profile>('/api/v1/me/profile', 'PATCH', patch);
}
