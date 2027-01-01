// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useTabRecovery } from '../src/features/system-management/tab-recovery';
import { clearInMemoryEditorDrafts } from '../src/editor-draft-storage';

const user = vi.hoisted(() => vi.fn());
vi.mock('../src/supabase-auth', () => ({ sessionUserId: user }));
const restored = vi.fn();
function Editor({ base }: { base: string }) {
  const [value, setValue] = useState<string | null>(null);
  const recovery = useTabRecovery('sheet:world', base, value, data => {
    restored(data);
    setValue(JSON.stringify(data));
    return true;
  });
  return <>{recovery.prompt}<button onClick={() => setValue('{"name":"Nova"}')}>Editar</button></>;
}
let root: Root;
const host = document.createElement('div');
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(host);
  sessionStorage.clear();
  restored.mockClear();
  user.mockReturnValue('a');
});
afterEach(() => { act(() => root.unmount()); clearInMemoryEditorDrafts(); vi.unstubAllGlobals(); });
function open(base: string) {
  act(() => root.render(null));
  act(() => root.render(<Editor base={base} />));
}
function click(label: string) {
  const button = [...host.querySelectorAll('button')].find(item => item.textContent === label)!;
  act(() => button.click());
}
it('isolates memory-only copies and forgets them on discard or session cleanup', () => {
  vi.stubGlobal('sessionStorage', { setItem() { throw new Error('Storage disabled'); } });
  open('1');
  click('Editar');
  expect(host.textContent).toContain('apenas na memória');
  user.mockReturnValue('b');
  open('1');
  expect(host.textContent).not.toContain('Recuperar');
  user.mockReturnValue('a');
  open('1');
  click('Descartar cópia local');
  open('1');
  expect(host.textContent).not.toContain('Recuperar');
  click('Editar');
  clearInMemoryEditorDrafts();
  open('1');
  expect(host.textContent).not.toContain('Recuperar');
});
it('does not move mounted editor data to a new account on rerender', () => {
  open('1');
  click('Editar');
  const otherKey = 'bifrost:editor-draft:v1:' + JSON.stringify(['b', 'sheet:world']);
  const otherDraft = JSON.stringify({ base: '1', data: '{"name":"Outra"}' });
  sessionStorage.setItem(otherKey, otherDraft);
  user.mockReturnValue('b');
  act(() => root.render(<Editor base="1" />));
  expect(sessionStorage.getItem(otherKey)).toBe(otherDraft);
  expect(host.textContent).not.toContain('Recuperar');
});
it('requires a matching server revision, account and explicit recovery', () => {
  open('1');
  click('Editar');
  user.mockReturnValue('b');
  open('1');
  expect(host.textContent).not.toContain('Recuperar');
  user.mockReturnValue('a');
  open('2');
  expect(host.textContent).toContain('servidor mudou');
  expect(host.textContent).toContain('Baixar cópia');
  expect(host.textContent).not.toContain('Recuperar');
  open('1');
  expect(restored).not.toHaveBeenCalled();
  click('Recuperar alterações');
  expect(restored).toHaveBeenCalledWith({ name: 'Nova' });
  open('1');
  click('Descartar cópia local');
  open('1');
  expect(host.textContent).not.toContain('Recuperar');
  expect(sessionStorage.length).toBe(0);
});
