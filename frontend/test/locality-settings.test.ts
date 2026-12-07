// @vitest-environment jsdom
import { act, createElement, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SystemLocalities } from '../src/features/system-management/system-localities';

const mocks = vi.hoisted(() => ({ characters: vi.fn(), create: vi.fn(), configure: vi.fn(), mutate: vi.fn(), lobby: vi.fn(), chats: vi.fn(), memberships: vi.fn(), createChat: vi.fn(), settings: vi.fn(), saveSettings: vi.fn(), router: { replace: vi.fn() } }));
vi.mock('next/navigation', () => ({ useRouter: () => mocks.router }));
vi.mock('../src/supabase-auth', () => ({ getValidAccessToken: async () => 'token' }));
vi.mock('../src/api', () => ({ getSystemCharacters: mocks.characters, createLobbyRoom: mocks.create, configureLobbyRoom: mocks.configure, getSystemChats: mocks.chats, getMySystemMemberships: mocks.memberships, createSystemChat: mocks.createChat, getRoomSettings: mocks.settings, saveRoomSettings: mocks.saveSettings, ApiError: class extends Error {} }));
vi.mock('../src/features/system-lobby/use-system-lobby', () => ({ useSystemLobby: mocks.lobby }));
vi.mock('../src/features/shell/modal', () => ({ Modal: ({ title, children }: { title: string; children: ReactNode }) => createElement('section', { 'data-editor': true }, createElement('h2', null, title), children) }));

const room = { kind: 'locality', featured: false, host_name: 'Dono', chat: { id: 'room', name: 'Taverna' } };
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.resetAllMocks();
  mocks.characters.mockResolvedValue({ characters: [{ id: 'character' }] });
  mocks.chats.mockResolvedValue({ chats: [{ id: 'room', name: 'Taverna', can_manage: true, player_count: 2, max_players: 5 }] });
  mocks.memberships.mockResolvedValue({ memberships: [{ game_system_id: 'system', role: 'owner' }] });
  mocks.settings.mockResolvedValue({ chat: { id: 'room', name: 'Taverna', max_players: 5 }, roles: [{ role: 'user', view: true, enter: true, write: false }], users: [], members: [] });
  mocks.saveSettings.mockImplementation(async (_id, input) => ({ ...await mocks.settings(), ...input }));
  mocks.mutate.mockImplementation(async operation => { await operation(); return true; });
  mocks.lobby.mockReturnValue({ data: { can_manage: true, rooms: [room] }, loading: false, busy: false, error: null, mutate: mocks.mutate, reload: vi.fn(), clearMutationError: vi.fn() });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); });
async function render() { await act(async () => root.render(createElement(SystemLocalities, { systemId: 'system' }))); }
async function click(label: string) { const button = [...host.querySelectorAll('button')].find(button => button.textContent === label); expect(button, `Missing button: ${label}`).toBeDefined(); await act(async () => button!.click()); }
async function name(value: string) {
  const input = host.querySelector<HTMLInputElement>('[data-editor] input')!;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); });
}
async function submit() { await act(async () => { host.querySelector('[data-editor] form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }); }

describe('localities in system settings', () => {
  it('edits room capacity and role permissions without leaving localities', async () => {
    await render(); await click('Configurar sala Taverna');
    const capacity = host.querySelector<HTMLInputElement>('input[type="number"]')!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(capacity, '8'); capacity.dispatchEvent(new Event('input', { bubbles: true })); });
    const playerPermissions = [...host.querySelectorAll('fieldset')].find(field => field.querySelector('legend')?.textContent === 'Jogador')!;
    await act(async () => playerPermissions.querySelectorAll<HTMLInputElement>('input')[2]!.click());
    await click('Salvar permissões');
    expect(mocks.saveSettings).toHaveBeenCalledWith('room', { max_players: 8, roles: [{ role: 'user', view: true, enter: true, write: true }], users: [] });
    expect(host.querySelector('main')).toBeNull();
    expect(host.querySelector('a[href$="/rooms"]')).toBeNull();
  });
  it('keeps room creation and configuration available without a character', async () => {
    mocks.characters.mockResolvedValue({ characters: [] });
    await render();
    expect(host.textContent).toContain('Criar sala');
    await click('Configurar sala Taverna');
    expect(host.querySelector('input[type="number"]')).not.toBeNull();
  });
  it('creates a room and opens its permissions in localities', async () => {
    mocks.createChat.mockResolvedValue({ chat: { id: 'room' } });
    await render();
    const form = host.querySelector('form')!;
    const input = form.querySelector('input')!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Bosque'); input.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(mocks.createChat).toHaveBeenCalledWith('system', { name: 'Bosque', description: '' });
    expect(host.textContent).toContain('Permissões de Taverna');
  });
  it('does not offer room creation to moderators but keeps room configuration', async () => {
    mocks.memberships.mockResolvedValue({ memberships: [{ game_system_id: 'system', role: 'mod' }] });
    await act(async () => root.render(createElement(SystemLocalities, { systemId: 'system', allowOrganization: false })));
    expect(host.textContent).not.toContain('Criar sala');
    expect(host.textContent).not.toContain('Organização no saguão');
    await click('Configurar sala Taverna');
    expect(host.querySelector('input[type="number"]')).not.toBeNull();
    expect(mocks.characters).not.toHaveBeenCalled();
  });
  it('creates a highlighted locality with explicit member access using the owner character', async () => {
    await render(); await click('Criar localidade'); await name(' Bosque ');
    const checks = host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    await act(async () => { checks[0]!.click(); checks[1]!.click(); });
    await submit();
    expect(mocks.create).toHaveBeenCalledWith('system', 'character', { name: 'Bosque', description: '', kind: 'locality', featured: true, max_players: null, open_to_members: true });
    expect(host.querySelector('[data-editor]')).toBeNull();
  });
  it('makes a newly created locality available for room configuration immediately', async () => {
    await render(); await click('Criar localidade'); await name('Bosque');
    mocks.chats.mockResolvedValue({ chats: [{ id: 'new-room', name: 'Bosque', can_manage: true, player_count: 0, max_players: null }] });
    await submit();
    expect(host.textContent).toContain('Configurar sala Bosque');
  });
  it('organizes existing localities without changing room permissions', async () => {
    await render(); await click('Organizar Taverna');
    await act(async () => host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
    await submit();
    expect(mocks.configure).toHaveBeenCalledWith('system', 'character', 'room', { kind: 'locality', featured: true });
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it('retains the form and draft when saving fails', async () => {
    mocks.mutate.mockResolvedValue(false);
    await render(); await click('Criar localidade'); await name('Bosque'); await submit();
    expect(host.querySelector<HTMLInputElement>('[data-editor] input')?.value).toBe('Bosque');
  });
  it('directs an owner without characters to character creation', async () => {
    mocks.characters.mockResolvedValue({ characters: [] });
    await render();
    expect(host.textContent).toContain('Crie um personagem');
    expect(host.querySelector('a')?.getAttribute('href')).toBe('/systems/system/characters');
    expect(mocks.lobby).not.toHaveBeenCalled();
  });
  it('offers retry when character loading fails', async () => {
    mocks.characters.mockRejectedValueOnce(new Error('Falha ao carregar'));
    await render(); expect(host.querySelector('[role="alert"]')?.textContent).toContain('Falha ao carregar');
    await click('Tentar novamente'); expect(host.textContent).toContain('Criar localidade');
  });
  it('does not expose creation when lobby authorization is lost', async () => {
    mocks.lobby.mockReturnValue({ data: { can_manage: false, rooms: [] }, loading: false, error: null });
    await render(); expect(host.textContent).not.toContain('Criar localidade');
  });
});
