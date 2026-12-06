// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessagesPanel } from '../src/features/messages/messages-panel';
import { ApiError, type SocialGroup, type SocialGroupMember } from '../src/api';

const mocks = vi.hoisted(() => ({
  router: { replace: vi.fn() }, inbox: vi.fn(),
  api: {
    getMyFriends: vi.fn(), getSocialGroup: vi.fn(), createSocialGroup: vi.fn(),
    renameSocialGroup: vi.fn(), changeSocialGroupMember: vi.fn(), transferSocialGroup: vi.fn(),
    leaveSocialGroup: vi.fn(), searchSocialProfiles: vi.fn(),
  },
}));
vi.mock('next/navigation', () => ({ useRouter: () => mocks.router }));
vi.mock('../src/supabase-auth', () => ({ hasSession: () => true, getValidAccessToken: async () => 'token' }));
vi.mock('../src/api', async original => ({ ...await original<typeof import('../src/api')>(), ...mocks.api }));
vi.mock('../src/features/messages/message-inbox', async original => ({ ...await original<typeof import('../src/features/messages/message-inbox')>(), loadMessageInbox: mocks.inbox }));

const api = mocks.api;
const friend: SocialGroupMember = { user_id: 'ana', display_name: 'Ana', username: 'ana' };
const date = '2026-12-04T12:00:00Z';
const group = (id: string, owner = 'owner'): SocialGroup => ({ id, name: `Grupo ${id.toUpperCase()}`, owner_user_id: owner, created_at: date });
function details(id: string, owner = 'owner') {
  return { group: group(id, owner), members: [{ user_id: 'owner', display_name: 'Titular', username: 'titular' }, friend], messages: [{ id: `message-${id}`, group_id: id, sender_user_id: 'ana', content: `Histórico ${id.toUpperCase()}`, created_at: date }] };
}
function inbox(userId = 'owner') {
  return { profile: { user_id: userId, display_name: userId }, warning: '', entries: ['a', 'b'].map(id => ({ type: 'group', id, name: `Grupo ${id.toUpperCase()}`, source: 'Grupo', preview: '', updatedAt: date, incomingAt: '' })) };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

let container: HTMLDivElement;
let root: Root;
async function render(active = true) { await act(async () => { root.render(createElement<NonNullable<Parameters<typeof MessagesPanel>[0]>>(MessagesPanel, { active })); }); }
async function click(element: HTMLElement) { await act(async () => { element.click(); }); }
function button(label: string) {
  const found = [...container.querySelectorAll('button')].find(node => node.textContent?.trim() === label || node.getAttribute('aria-label') === label);
  if (!found) throw new Error(`Button missing: ${label}`);
  return found;
}
async function input(selector: string, value: string) {
  const element = container.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
  expect(element, selector).not.toBeNull();
  await act(async () => {
    const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function submit(selector: string) {
  const form = container.querySelector(selector)!;
  expect(form, selector).not.toBeNull();
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
}
const heading = () => container.querySelector('[data-messages-heading]')?.textContent;
async function openGroup(id: string) {
  const row = [...container.querySelectorAll<HTMLButtonElement>('.messages-inbox-row')].find(node => node.textContent?.includes(`Grupo ${id.toUpperCase()}`));
  expect(row).toBeDefined();
  await click(row!);
}
async function newGroup() {
  await click(button('Filtrar conversas'));
  await click(button('Novo grupo'));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.resetAllMocks();
  localStorage.clear();
  mocks.inbox.mockImplementation(async () => inbox());
  api.getMyFriends.mockResolvedValue({ friends: [friend], incoming_requests: [], outgoing_requests: [] });
  api.getSocialGroup.mockImplementation(async id => details(id));
  api.createSocialGroup.mockResolvedValue({ group: group('c') });
  api.renameSocialGroup.mockResolvedValue({ status: 'ok' });
  api.changeSocialGroupMember.mockResolvedValue({ status: 'ok' });
  api.transferSocialGroup.mockResolvedValue({ status: 'ok' });
  api.leaveSocialGroup.mockResolvedValue({ status: 'ok' });
  api.searchSocialProfiles.mockResolvedValue({ results: [] });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  container.remove();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('mounted group creation', () => {
  it('retains the name and selected friends when returning to the form in the same account', async () => {
    await render(); await newGroup(); await input('#new-group-name', 'Rascunho da mesa');
    await click(container.querySelector<HTMLInputElement>('input[value="ana"]')!);
    await click(button('Voltar às conversas')); await newGroup();
    expect(container.querySelector('#new-group-name')).toHaveProperty('value', 'Rascunho da mesa');
    expect(container.querySelector('input[value="ana"]')).toHaveProperty('checked', true);
    expect(api.createSocialGroup).not.toHaveBeenCalled();
  });

  it('does not replace the new account friend list with a late result from the previous account', async () => {
    const first = deferred<unknown>();
    const bia = { user_id: 'bia', display_name: 'Bia', username: 'bia' };
    api.getMyFriends.mockReturnValueOnce(first.promise).mockResolvedValueOnce({ friends: [bia], incoming_requests: [], outgoing_requests: [] });
    await render(); await newGroup(); await render(false);
    mocks.inbox.mockResolvedValue(inbox('other-account'));
    await render(true); await newGroup();
    await act(async () => { first.resolve({ friends: [friend], incoming_requests: [], outgoing_requests: [] }); });
    expect(container.querySelector('input[value="bia"]')).not.toBeNull();
    expect(container.querySelector('input[value="ana"]')).toBeNull();
    expect(button('Criar grupo').disabled).toBe(true);
  });

  it('waits for friends, sends the selected IDs once and opens the created group', async () => {
    const friends = deferred<unknown>();
    const creation = deferred<unknown>();
    api.getMyFriends.mockReturnValueOnce(friends.promise);
    api.createSocialGroup.mockReturnValueOnce(creation.promise);
    await render(); await newGroup();
    await input('#new-group-name', 'Nossa mesa');
    expect(button('Criar grupo').disabled).toBe(true);
    await submit('.group-creation-form');
    expect(api.createSocialGroup).not.toHaveBeenCalled();
    await act(async () => { friends.resolve({ friends: [friend], incoming_requests: [], outgoing_requests: [] }); });
    await click(container.querySelector<HTMLInputElement>('input[value="ana"]')!);
    await submit('.group-creation-form');
    expect(api.createSocialGroup).toHaveBeenCalledExactlyOnceWith('Nossa mesa', ['ana']);
    expect(container.querySelector<HTMLInputElement>('#new-group-name')?.disabled).toBe(true);
    await act(async () => { creation.resolve({ group: group('c') }); });
    expect(heading()).toBe('Grupo C');
    expect(container.textContent).toContain('Histórico C');
  });

  it('shows friend loading failure and supports an explicit retry', async () => {
    api.getMyFriends.mockRejectedValueOnce(new Error('Amigos indisponíveis'));
    await render(); await newGroup(); await input('#new-group-name', 'Mesa');
    expect(container.querySelector('[role="alert"]')?.textContent).toBe('Amigos indisponíveis');
    expect(button('Criar grupo').disabled).toBe(true);
    await click(button('Tentar novamente'));
    expect(container.textContent).toContain('Ana');
    expect(button('Criar grupo').disabled).toBe(false);
  });

  it('retains the form and selection after failure without replaying the mutation', async () => {
    api.createSocialGroup.mockRejectedValueOnce(new Error('Criação indisponível'));
    await render(); await newGroup(); await input('#new-group-name', 'Mesa');
    await click(container.querySelector<HTMLInputElement>('input[value="ana"]')!);
    await submit('.group-creation-form');
    expect(container.querySelector('#new-group-name')).toHaveProperty('value', 'Mesa');
    expect(container.querySelector('input[value="ana"]')).toHaveProperty('checked', true);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Criação indisponível');
    expect(api.createSocialGroup).toHaveBeenCalledTimes(1);
    await submit('.group-creation-form');
    expect(api.createSocialGroup).toHaveBeenCalledTimes(2);
    expect(heading()).toBe('Grupo C');
  });

  it.each(['success', 'failure'])('ignores a late creation %s after returning to the inbox', async outcome => {
    const creation = deferred<unknown>();
    api.createSocialGroup.mockReturnValueOnce(creation.promise);
    await render(); await newGroup(); await input('#new-group-name', 'Mesa');
    await submit('.group-creation-form');
    await click(button('Voltar às conversas'));
    await act(async () => { if (outcome === 'success') creation.resolve({ group: group('c') }); else creation.reject(new Error('Falha da criação anterior')); });
    expect(heading()).toBe('Mensagens');
    expect(container.querySelector('.messages-conversation')).toBeNull();
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it('does not create twice when two submits arrive before the next render', async () => {
    const creation = deferred<unknown>();
    api.createSocialGroup.mockReturnValue(creation.promise);
    await render(); await newGroup(); await input('#new-group-name', 'Mesa');
    const form = container.querySelector('.group-creation-form')!;
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(api.createSocialGroup).toHaveBeenCalledTimes(1);
    await act(async () => { creation.resolve({ group: group('c') }); });
  });

  it('discards a pending creation and its form when the account changes', async () => {
    const creation = deferred<unknown>();
    api.createSocialGroup.mockReturnValueOnce(creation.promise);
    await render(); await newGroup(); await input('#new-group-name', 'Mesa da conta anterior');
    await click(container.querySelector<HTMLInputElement>('input[value="ana"]')!);
    await submit('.group-creation-form');
    await render(false);
    mocks.inbox.mockResolvedValue(inbox('other-account'));
    await render(true);
    await act(async () => { creation.resolve({ group: group('c') }); });
    expect(heading()).toBe('Mensagens');
    await newGroup();
    expect(container.querySelector('#new-group-name')).toHaveProperty('value', '');
    expect(container.querySelector('input[value="ana"]')).toHaveProperty('checked', false);
  });

  it('ignores a creation response while the panel is closed and retains the same-account draft', async () => {
    const creation = deferred<unknown>();
    api.createSocialGroup.mockReturnValueOnce(creation.promise);
    await render(); await newGroup(); await input('#new-group-name', 'Mesa'); await submit('.group-creation-form');
    await render(false);
    await act(async () => { creation.resolve({ group: group('c') }); });
    await render(true);
    expect(heading()).toBe('Novo grupo');
    expect(container.querySelector('#new-group-name')).toHaveProperty('value', 'Mesa');
    expect(button('Criar grupo').disabled).toBe(false);
  });

  it('does not let an abandoned request unlock or overwrite a newer creation', async () => {
    const first = deferred<unknown>(), second = deferred<unknown>();
    api.createSocialGroup.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    await render(); await newGroup(); await input('#new-group-name', 'Primeira'); await submit('.group-creation-form');
    await click(button('Voltar às conversas')); await newGroup();
    await input('#new-group-name', 'Segunda'); await submit('.group-creation-form');
    expect(api.createSocialGroup).toHaveBeenCalledTimes(2);
    await act(async () => { first.resolve({ group: group('c') }); });
    expect(heading()).toBe('Novo grupo');
    expect(container.querySelector('#new-group-name')).toHaveProperty('value', 'Segunda');
    expect(container.querySelector('#new-group-name')).toHaveProperty('disabled', true);
    await act(async () => { second.resolve({ group: group('d') }); });
    expect(heading()).toBe('Grupo D');
  });
});

describe('mounted group administration', () => {
  it.each([403, 404])('clears the current group and draft after a permission failure %s without retrying the mutation', async status => {
    await render(); await openGroup('a');
    await input('.messages-composer textarea', 'Rascunho privado');
    api.changeSocialGroupMember.mockRejectedValueOnce(new ApiError(status, 'Acesso ao grupo indisponível'));
    await click(button('Remover Ana'));
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Acesso ao grupo indisponível');
    expect(container.querySelector('.messages-conversation')).toBeNull();
    expect(container.querySelector('.messages-group-settings')).toBeNull();
    expect(api.changeSocialGroupMember).toHaveBeenCalledTimes(1);
    await click(button('Tentar novamente'));
    expect(container.querySelector('.messages-composer textarea')).toHaveProperty('value', '');
    expect(api.changeSocialGroupMember).toHaveBeenCalledTimes(1);
  });

  it('ignores a late group read after a different group is selected', async () => {
    const first = deferred<unknown>();
    api.getSocialGroup.mockImplementation(id => id === 'a' ? first.promise : Promise.resolve(details(id)));
    await render(); await openGroup('a');
    await click(button('Voltar às conversas')); await openGroup('b');
    await act(async () => { first.resolve(details('a')); });
    expect(heading()).toBe('Grupo B');
    expect(container.textContent).toContain('Histórico B');
    expect(container.textContent).not.toContain('Histórico A');
  });

  it('renames a group and refreshes its visible title', async () => {
    await render(); await openGroup('a');
    await input('.messages-group-settings form input', 'Nova mesa');
    api.renameSocialGroup.mockImplementation(async () => {
      api.getSocialGroup.mockImplementation(async id => ({ ...details(id), group: { ...group(id), name: 'Nova mesa' } }));
      return { status: 'ok' };
    });
    await submit('.messages-group-settings form');
    expect(api.renameSocialGroup).toHaveBeenCalledExactlyOnceWith('a', 'Nova mesa');
    expect(heading()).toBe('Nova mesa');
  });

  it('does not offer owner actions to another member and leaves the current group', async () => {
    api.getSocialGroup.mockImplementation(async id => details(id, 'ana'));
    await render(); await openGroup('a');
    expect(container.querySelector('.messages-group-settings form')).toBeNull();
    expect(container.textContent).not.toContain('Remover Ana');
    await click(button('Sair do grupo'));
    expect(api.leaveSocialGroup).toHaveBeenCalledExactlyOnceWith('a');
    expect(heading()).toBe('Mensagens');
  });

  it('keeps the new conversation when leaving the previous group finishes late', async () => {
    const leaving = deferred<unknown>();
    api.leaveSocialGroup.mockReturnValueOnce(leaving.promise);
    await render(); await openGroup('a'); await click(button('Sair do grupo'));
    await click(button('Voltar às conversas')); await openGroup('b');
    await act(async () => { leaving.resolve({ status: 'ok' }); });
    expect(heading()).toBe('Grupo B');
    expect(container.textContent).toContain('Histórico B');
  });

  it('does not show a late administration error in a different conversation', async () => {
    const removal = deferred<unknown>();
    api.changeSocialGroupMember.mockReturnValueOnce(removal.promise);
    await render(); await openGroup('a'); await click(button('Remover Ana'));
    await click(button('Voltar às conversas')); await openGroup('b');
    await act(async () => { removal.reject(new Error('Falha exclusiva do grupo A')); });
    expect(heading()).toBe('Grupo B');
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it('does not repeat a membership mutation before the next render', async () => {
    const removal = deferred<unknown>();
    api.changeSocialGroupMember.mockReturnValueOnce(removal.promise);
    await render(); await openGroup('a');
    const remove = button('Remover Ana');
    await act(async () => { remove.click(); remove.click(); });
    expect(api.changeSocialGroupMember).toHaveBeenCalledExactlyOnceWith('a', 'ana', false);
    await act(async () => { removal.resolve({ status: 'ok' }); });
  });

  it.each(['success', 'failure'])('isolates a late leave %s from another account opening the same group', async outcome => {
    const leaving = deferred<unknown>();
    api.leaveSocialGroup.mockReturnValueOnce(leaving.promise);
    await render(); await openGroup('a'); await click(button('Sair do grupo'));
    await render(false);
    mocks.inbox.mockResolvedValue(inbox('other-account'));
    await render(true); await openGroup('a');
    await act(async () => { if (outcome === 'success') leaving.resolve({ status: 'ok' }); else leaving.reject(new Error('Falha da conta anterior')); });
    expect(heading()).toBe('Grupo A');
    expect(container.textContent).toContain('Histórico A');
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it('refreshes members after removing someone', async () => {
    await render(); await openGroup('a');
    api.changeSocialGroupMember.mockImplementation(async () => {
      api.getSocialGroup.mockImplementation(async id => ({ ...details(id), members: details(id).members.filter(member => member.user_id !== 'ana') }));
      return { status: 'ok' };
    });
    await click(button('Remover Ana'));
    expect(api.changeSocialGroupMember).toHaveBeenCalledExactlyOnceWith('a', 'ana', false);
    expect(container.textContent).not.toContain('Remover Ana');
  });

  it('updates owner controls after transferring administration', async () => {
    await render(); await openGroup('a');
    api.transferSocialGroup.mockImplementation(async () => {
      api.getSocialGroup.mockImplementation(async id => details(id, 'ana'));
      return { status: 'ok' };
    });
    await click(button('Transferir administração para Ana'));
    expect(api.transferSocialGroup).toHaveBeenCalledExactlyOnceWith('a', 'ana');
    expect(container.querySelector('.messages-group-settings form')).toBeNull();
    expect(container.textContent).toContain('Ana · Criador');
  });

  it('adds a searched player and disables adding the same member again', async () => {
    const bia = { user_id: 'bia', display_name: 'Bia', username: 'bia' };
    api.searchSocialProfiles.mockResolvedValue({ results: [bia] });
    await render(); await openGroup('a');
    await input('.messages-group-invite input', 'bia');
    await act(async () => { await vi.advanceTimersByTimeAsync(251); });
    api.changeSocialGroupMember.mockImplementation(async () => {
      api.getSocialGroup.mockImplementation(async id => ({ ...details(id), members: [...details(id).members, bia] }));
      return { status: 'ok' };
    });
    await click(button('Adicionar Bia'));
    expect(api.changeSocialGroupMember).toHaveBeenCalledExactlyOnceWith('a', 'bia', true);
    expect(container.querySelector('.messages-group-settings')?.textContent).toContain('Bia');
    await act(async () => { await vi.advanceTimersByTimeAsync(251); });
    expect(button('Adicionar Bia').disabled).toBe(true);
  });
});
