// @vitest-environment jsdom
import { act, createElement, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LobbyRoomEditor } from '../src/features/system-lobby/lobby-room-editor';

vi.mock('../src/features/shell/modal', () => ({ Modal: ({ title, children }: { title: string; children: ReactNode }) => createElement('section', null, createElement('h2', null, title), children) }));

let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

describe('table creation type', () => {
  it('creates only voice tables', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    await act(async () => root.render(createElement(LobbyRoomEditor, { busy: false, error: null, onSave, onClose: vi.fn() })));
    expect(host.querySelector('h2')?.textContent).toBe('Criar mesa');
    expect(host.querySelector('select')).toBeNull();
    const name = host.querySelector('input')!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'Aventura'); name.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(onSave).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: 'Aventura', max_players: 5 }));
  });
});
