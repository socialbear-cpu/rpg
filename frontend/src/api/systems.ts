import type { GameSystem, SystemTagOption, UpdateGameSystemInput, CreateGameSystemInput, SystemRole, SystemMembership, SystemMemberships, SystemMemberCharacterSearchResult } from '@rpg/contracts/http/systems';
export type { GameSystem, SystemTagOption, UpdateGameSystemInput, CreateGameSystemInput, SystemRole, SystemMembership, SystemMemberships, SystemMemberCharacterSearchResult };
import type { CharacterSheetDefinition } from './sheets';
import { authenticatedRequest, jsonRequest } from './client';
import { config } from '../config';
import { getValidAccessToken } from '../supabase-auth';
import type { SystemManagementContext } from '@rpg/contracts/http/systems';
export type { SystemManagementContext };

export function getSystemManagementContext(systemId: string) {
  return authenticatedRequest<SystemManagementContext>(`/api/v1/game-systems/${encodeURIComponent(systemId)}/management`);
}

export async function getMySystemMemberships() {
  return authenticatedRequest<SystemMemberships>('/api/v1/me/system-memberships');
}

export function searchSystemMembersByCharacterName(gameSystemId: string, query: string) {
  const params = new URLSearchParams({ query });
  return authenticatedRequest<{ status: 'ok'; results: SystemMemberCharacterSearchResult[] }>(
    `/api/v1/owner/game-systems/${encodeURIComponent(gameSystemId)}/members/search?${params.toString()}`,
  );
}

export async function setSystemModerator(gameSystemId: string, userId: string, isModerator: boolean) {
  return jsonRequest<{ status: 'updated' }>(
    `/api/v1/owner/game-systems/${encodeURIComponent(gameSystemId)}/members/${encodeURIComponent(userId)}/moderator`,
    'PUT', { is_moderator: isModerator },
  );
}

export function getGameSystems(options: { includeArchived?: boolean } = {}) {
  const query = options.includeArchived ? '?include_archived=true' : '';
  return authenticatedRequest<{ systems: GameSystem[] }>(`/api/v1/game-systems${query}`);
}

export function createGameSystem(input: CreateGameSystemInput) {
  return jsonRequest<{ system: GameSystem; definition: CharacterSheetDefinition }>('/api/v1/game-systems', 'POST', input);
}

export function getGameSystemTagOptions() {
  return authenticatedRequest<{ tags: SystemTagOption[] }>('/api/v1/game-system-tags');
}

export function updateGameSystem(systemId: string, input: UpdateGameSystemInput) {
  return jsonRequest<{ system: GameSystem }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}`, 'PUT', input);
}

export function updateGameSystemLifecycle(systemId: string, action: 'archive' | 'activate') {
  return jsonRequest<{ status: 'archived' | 'activated'; is_active: boolean }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/lifecycle`,
    'PATCH', { action },
  );
}

export function deleteGameSystem(systemId: string) {
  return authenticatedRequest<{ status: 'deleted' }>(`/api/v1/game-systems/${encodeURIComponent(systemId)}`, {
    method: 'DELETE',
  });
}

export function getGameSystemCoverUrl(path: string | null | undefined) {
  if (!path) return null;
  const encodedPath = path.split('/').map((segment) => encodeURIComponent(segment)).join('/');
  return `${config.supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/game-system-covers/${encodedPath}`;
}

export async function uploadGameSystemCover(systemId: string, file: File) {
  const token = await getValidAccessToken();
  if (!token) throw new Error('Entre na sua conta antes de continuar.');
  const extensions: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
  };
  const extension = extensions[file.type];
  if (!extension) throw new Error('Use uma imagem JPEG, PNG, WebP ou AVIF.');
  if (file.size === 0 || file.size > 5 * 1024 * 1024) throw new Error('A imagem deve ter no máximo 5 MB.');
  const path = `${systemId}/${globalThis.crypto.randomUUID()}.${extension}`;
  const response = await fetch(`${config.supabaseUrl.replace(/\/$/, '')}/storage/v1/object/game-system-covers/${path.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST',
    headers: {
      apikey: config.supabasePublishableKey,
      Authorization: `Bearer ${token}`,
      'Content-Type': file.type,
      'x-upsert': 'false',
    },
    body: file,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as { message?: string; error?: string };
    throw new Error(data.message || data.error || `Não foi possível enviar a imagem (HTTP ${response.status}).`);
  }
  return path;
}

export async function deleteGameSystemCover(path: string) {
  const token = await getValidAccessToken();
  if (!token) throw new Error('Entre na sua conta antes de continuar.');
  if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|avif)$/i.test(path)) throw new Error('Caminho de imagem inválido.');
  const response = await fetch(`${config.supabaseUrl.replace(/\/$/, '')}/storage/v1/object/game-system-covers`, {
    method: 'DELETE',
    headers: {
      apikey: config.supabasePublishableKey,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prefixes: [path] }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as { message?: string; error?: string };
    throw new Error(data.message || data.error || `Não foi possível remover a imagem (HTTP ${response.status}).`);
  }
  const removed = await response.json();
  if (!Array.isArray(removed) || !removed.some(item => item?.name === path)) {
    throw new Error('Remoção da capa não confirmada.');
  }
}

export function requestSystemAccess(systemId: string, password: string) {
  return jsonRequest<{ status: 'authorized' }>(
    `/api/v1/game-systems/${encodeURIComponent(systemId)}/access`,
    'POST', { system_password: password },
  );
}
