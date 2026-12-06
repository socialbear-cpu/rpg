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
  it.each([false, true])('saves the selected table type (voice=%s)', async voice => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    await act(async () => root.render(createElement(LobbyRoomEditor, { room: null, initialKind: 'table', allowText: true, allowVoice: true, busy: false, error: null, onSave, onClose: vi.fn() })));
    expect(host.querySelector('h2')?.textContent).toBe('Criar mesa');
    const select = host.querySelector('select')!;
    expect(select.closest('label')?.textContent).toContain('Tipo da mesa');
    expect([...select.options].map(option => option.text)).toEqual(['Texto', 'Voz']);
    await act(async () => { select.value = voice ? 'voice' : 'table'; select.dispatchEvent(new Event('change', { bubbles: true })); });
    const name = host.querySelector('input')!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'Aventura'); name.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(onSave).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: 'Aventura', kind: 'table', max_players: 5 }), voice);
  });

  it.each([{ allowText: true, allowVoice: false, value: 'table' }, { allowText: false, allowVoice: true, value: 'voice' }])('shows only the enabled type ($value)', async ({ allowText, allowVoice, value }) => {
    await act(async () => root.render(createElement(LobbyRoomEditor, { room: null, initialKind: 'table', allowText, allowVoice, busy: true, error: null, onSave: vi.fn(), onClose: vi.fn() })));
    const select = host.querySelector('select')!;
    expect([...select.options].map(option => option.value)).toEqual([value]);
    expect(select.value).toBe(value);
    expect(select.disabled).toBe(true);
  });
});
