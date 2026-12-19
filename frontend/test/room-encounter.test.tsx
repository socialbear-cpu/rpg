// @vitest-environment jsdom
import type { RoomEncounterState } from '@rpg/contracts/http/encounters';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError, authenticatedRequest, jsonRequest } from '../src/api/client';
import { RoomEncounter } from '../src/features/system-lobby/room-encounter';

vi.mock('../src/api/client', async importOriginal => {
  const actual = await importOriginal<typeof import('../src/api/client')>();
  return { ...actual, authenticatedRequest: vi.fn(), jsonRequest: vi.fn() };
});

const candidate = { character_id: 'alice', character_name: 'Ayla' };
const publicState: RoomEncounterState = {
  can_manage: false, room_open: true, candidates: [],
  encounter: {
    id: 'first', revision: 1, title: 'Ruínas', status: 'active', started_at: '2026-12-18T10:00:00Z',
    ended_at: null, participants: [], history: [],
  },
};
const path = '/api/v1/game-systems/system/rooms/arena/encounter';
const read = vi.mocked(authenticatedRequest);
const submit = vi.mocked(jsonRequest);
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

async function open(state: RoomEncounterState) {
  read.mockResolvedValue(state);
  await act(async () => root.render(<RoomEncounter systemId="system" roomId="arena" />));
  expect(read).not.toHaveBeenCalled();
  await act(async () => {
    host.querySelector('details')!.open = true;
    await new Promise(resolve => setTimeout(resolve, 10));
  });
  expect(read).toHaveBeenCalledWith(path);
}

function button(text: string) {
  return [...host.querySelectorAll('button')].find(element => element.textContent === text);
}

it('shows encounter state without management actions for an admitted player', async () => {
  await open(publicState);
  expect(host.textContent).toContain('Ruínas');
  expect(host.textContent).toContain('Histórico do encontro');
  expect(button('Pausar')).toBeUndefined();
  expect(host.querySelector('form')).toBeNull();
});

it('enrolls an admitted character and refreshes on a stale subsequent mutation without retrying it', async () => {
  await open({ ...publicState, can_manage: true, candidates: [candidate] });
  const updated = {
    ...publicState, can_manage: true,
    encounter: { ...publicState.encounter!, revision: 2, participants: [{ ...candidate, joined_at: '2026-12-18T10:01:00Z' }] },
  };
  submit.mockResolvedValueOnce(updated);
  await act(async () => button('Adicionar')!.click());
  expect(submit).toHaveBeenLastCalledWith(path, 'POST', {
    action: 'add_participant', character_id: 'alice', encounter_id: 'first', expected_revision: 1,
  });
  expect(host.querySelector('[aria-label="Remover Ayla"]')).not.toBeNull();

  submit.mockRejectedValueOnce(new ApiError(409, 'O estado do encontro mudou.'));
  read.mockResolvedValue({ ...updated, encounter: { ...updated.encounter, revision: 3, status: 'paused' } });
  await act(async () => button('Pausar')!.click());
  expect(submit).toHaveBeenLastCalledWith(path, 'POST', {
    action: 'pause', encounter_id: 'first', expected_revision: 2,
  });
  expect(submit).toHaveBeenCalledTimes(2);
  expect(host.textContent).toContain('O estado do encontro mudou.');
  expect(button('Retomar')).toBeDefined();
});
