// @vitest-environment jsdom
import { act, createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ManagementDraftsProvider, useManagementDraft, useManagementDrafts } from '../src/features/system-management/management-drafts-provider';
import { useManagementNavigation } from '../src/features/system-management/use-management-navigation';
import { installManagementHistoryGuard } from '../src/features/system-management/management-history-guard';

installManagementHistoryGuard();

vi.mock('../src/features/shell/modal', () => ({ Modal: ({ open, children, actions }: { open: boolean; children: unknown; actions: unknown }) => open ? h('div', { role: 'dialog' }, children as never, actions as never) : null }));
let fail = false;
const router = { push: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
function Editor() {
  const [value, setValue] = useState('');
  const [saved, setSaved] = useState('');
  useManagementDraft('editor', { dirty: value !== saved, saving: false, save: async () => { if (fail) return false; setSaved(value); return true; }, discard: () => setValue(saved) });
  const { section, selectSection } = useManagementNavigation(false);
  const drafts = useManagementDrafts();
  return h('div', null, h('p', null, section), h('input', { value, onChange: e => setValue(e.currentTarget.value) }),
    h('button', { onClick: () => selectSection('events') }, 'Eventos'),
    h('a', { href: '/dashboard' }, 'Sair'),
    h('output', null, drafts?.hasPending ? 'Pendente' : 'Salvo'));
}
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); fail = false;
  history.replaceState(null, '', '/dashboard/systems/s/manage#overview');
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  await act(async () => root.render(h(ManagementDraftsProvider, null, h(Editor))));
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); });
async function click(text: string) { await act(async () => [...host.querySelectorAll('button')].find(b => b.textContent === text)!.click()); }
async function edit() { await act(async () => { const input = host.querySelector('input')!; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Rascunho'); input.dispatchEvent(new Event('input', { bubbles: true })); }); }
it('updates URL and follows history events', async () => {
  await click('Eventos'); expect(location.hash).toBe('#events');
  await act(async () => { history.replaceState(history.state, '', '#sheet'); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); });
  expect(host.querySelector('p')?.textContent).toBe('sheet');
});
it('keeps the URL and draft when staying or when saving fails', async () => {
  await edit(); await click('Eventos'); expect(host.querySelector('[role=dialog]')).not.toBeNull(); expect(location.hash).toBe('#overview');
  await click('Permanecer na página'); expect(host.querySelector('input')?.value).toBe('Rascunho');
  await click('Eventos'); fail = true; await click('Salvar e continuar');
  expect(location.hash).toBe('#overview'); expect(host.querySelector('input')?.value).toBe('Rascunho'); expect(host.querySelector('[role=dialog]')).not.toBeNull();
});
it('saves before continuing and discards only after an explicit choice', async () => {
  await edit(); await click('Eventos'); await click('Salvar e continuar'); expect(location.hash).toBe('#events'); expect(host.querySelector('output')?.textContent).toBe('Salvo');
});
it('warns on reload only while a draft is pending', async () => {
  let event = new Event('beforeunload', { cancelable: true }); dispatchEvent(event); expect(event.defaultPrevented).toBe(false);
  await edit(); event = new Event('beforeunload', { cancelable: true }); dispatchEvent(event); expect(event.defaultPrevented).toBe(true);
  await click('Eventos'); await click('Descartar alterações'); expect(location.hash).toBe('#events'); expect(host.querySelector('input')?.value).toBe('');
});
