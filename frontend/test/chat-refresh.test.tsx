// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Chats } from '../src/features/chats/chats';

const api = vi.hoisted(() => ({ getCharacterChats: vi.fn(), getCharacterChatMessages: vi.fn() }));
vi.mock('../src/api', () => api);
vi.mock('../src/features/chats/live-chat', () => ({ listenForChat: () => () => {} }));
vi.mock('../src/features/social/invite-friend-control', () => ({ InviteFriendControl: () => null }));

it('keeps typing and history intact across lobby updates until room access is revoked', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const render = (revision: number) => act(async () => {
    root.render(<Chats characterId="hero" preferredChatId="room" view="compact" reloadToken={revision} />);
  });
  const chat = { id: 'room', name: 'Bosque', is_member: true, permissions: { view: true, write: true } };
  api.getCharacterChats.mockResolvedValue({ chats: [chat] });
  api.getCharacterChatMessages.mockResolvedValue({ messages: [] });
  try {
    await render(1);
    const input = host.querySelector('textarea')!;
    const history = host.querySelector('ol')!;
    history.scrollTop = 42;
    input.focus();
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, 'Olá grupo');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    input.setSelectionRange(3, 3);
    await render(2);
    expect(document.activeElement === input).toBe(true);
    expect(input.disabled).toBe(false);
    expect(input.value).toBe('Olá grupo');
    expect(input.selectionStart).toBe(3);
    expect(host.querySelector('ol')).toBe(history);
    expect(history.scrollTop).toBe(42);

    api.getCharacterChats.mockResolvedValue({ chats: [] });
    await render(3);
    expect(host.querySelector('textarea')).toBeNull();
    expect(host.querySelector('ol')).toBeNull();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
