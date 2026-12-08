// @vitest-environment jsdom
import { act, createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, it, expect, vi } from 'vitest';
import { useAutosaveField } from '../src/features/store/use-autosave-field';
import { ManagementDraftsProvider, useManagementDrafts } from '../src/features/system-management/management-drafts-provider';
vi.mock('../src/features/shell/modal', () => ({ Modal: ({ open, actions }: { open: boolean; actions: never }) => open ? h('div', { role: 'dialog' }, actions) : null }));
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
const save = vi.fn();
function Editor() {
  const field = useAutosaveField<string>('old', save, value => value.trim().length > 0);
  const second = useAutosaveField<string>('image', save, value => value.trim().length > 0);
  const drafts = useManagementDrafts(); const [left, setLeft] = useState(false);
  return h('div', null, h('input', { value: field.value, onChange: e => field.onChange(e.currentTarget.value) }),h('input',{id:'second',value:second.value,onChange:e=>second.onChange(e.currentTarget.value)}), h('button', { onClick: () => drafts!.requestNavigation(() => setLeft(true)) }, 'Sair'), h('output', null, left ? 'Saiu' : field.status));
}
beforeEach(async () => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.useFakeTimers(); save.mockReset(); host = document.createElement('div'); document.body.append(host); root = createRoot(host); await act(async () => root.render(h(ManagementDraftsProvider, null, h(Editor)))); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); });
async function edit(value: string) { await act(async () => { const input = host.querySelector('input')!; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); }); }
async function click(text: string) { await act(async () => [...host.querySelectorAll('button')].find(b => b.textContent === text)!.click()); }
it('cancels an unsent autosave when explicitly discarding', async () => {
  await edit('new'); await click('Sair'); await click('Descartar alterações'); await act(async () => vi.advanceTimersByTimeAsync(1000));
  expect(save).not.toHaveBeenCalled(); expect(host.querySelector('input')?.value).toBe('old'); expect(host.textContent).toContain('Saiu');
});
it('flushes autosave and blocks navigation on failure until retry succeeds', async () => {
  save.mockRejectedValueOnce(new Error('Offline')).mockResolvedValue(undefined);
  await edit('new'); await click('Sair'); await click('Salvar e continuar'); expect(host.textContent).not.toContain('Saiu'); expect(host.querySelector('input')?.value).toBe('new');
  await click('Salvar e continuar'); expect(save).toHaveBeenLastCalledWith('new'); expect(host.textContent).toContain('Saiu');
});
it('waits for an in-flight revision before saving a newer value', async () => {
  let resolve!: () => void; save.mockImplementationOnce(() => new Promise<void>(done => { resolve = done; })).mockResolvedValue(undefined);
  await edit('first'); await act(async () => vi.advanceTimersByTimeAsync(500)); await edit('second');
  await click('Sair'); await click('Salvar e continuar'); expect(host.textContent).not.toContain('Saiu');
  await act(async () => { resolve(); });
  expect(save.mock.calls.map(call => call[0])).toEqual(['first', 'second']); expect(host.textContent).toContain('Saiu');
});
it('freezes all pending fields before waiting for the first discard',async()=>{
 let resolve!:()=>void;save.mockImplementationOnce(()=>new Promise<void>(done=>{resolve=done})).mockResolvedValue(undefined);
 await edit('first');await act(async()=>vi.advanceTimersByTimeAsync(500));
 await act(async()=>{const input=host.querySelector<HTMLInputElement>('#second')!;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'unsent');input.dispatchEvent(new Event('input',{bubbles:true}));});
 await click('Sair');await click('Descartar alterações');await act(async()=>vi.advanceTimersByTimeAsync(1000));expect(save.mock.calls.map(call=>call[0])).toEqual(['first']);
 await act(async()=>resolve());expect(host.querySelector<HTMLInputElement>('#second')!.value).toBe('image');expect(host.textContent).toContain('Saiu');
});
