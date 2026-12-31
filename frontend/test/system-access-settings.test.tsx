// @vitest-environment jsdom
import{act,createElement as h}from'react';import{createRoot}from'react-dom/client';import{it,expect,vi,beforeEach,afterEach}from'vitest';import{SystemAccessSettings}from'../src/features/system-management/system-access-settings';
const api=vi.hoisted(()=>({read:vi.fn(),save:vi.fn(),preview:vi.fn()}));vi.mock('../src/api/system-settings',()=>({getSystemAccessSettings:api.read,saveSystemAccessSettings:api.save,previewSystemAccessSettings:api.preview}));vi.mock('../src/features/shell/modal',()=>({Modal:({children,actions}:any)=>h('div',{role:'dialog'},children,actions)}));
let host:HTMLDivElement,root:ReturnType<typeof createRoot>;beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.clearAllMocks();api.read.mockResolvedValue({access_mode:'approval',revision:2,pending_requests:3,password_configured:false});api.preview.mockResolvedValue({access_mode:'approval',revision:2,pending_requests:3,password_configured:false});host=document.createElement('div');document.body.append(host);root=createRoot(host);});afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});
const submit=()=>act(async()=>host.querySelector('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
it('offers exactly four modes and keeps existing members when editing policy',async()=>{await act(async()=>root.render(h(SystemAccessSettings,{systemId:'s'})));expect(host.querySelectorAll('select option')).toHaveLength(4);expect(host.textContent).toContain('Membros atuais mantêm acesso');expect(host.querySelector('input[type="password"]')).toBeNull();});
it('confirms cancellation of pending requests before saving and retains a conflicted selection',async()=>{api.save.mockRejectedValue(Error('A configuração mudou'));await act(async()=>root.render(h(SystemAccessSettings,{systemId:'s'})));await act(async()=>{const select=host.querySelector('select')!;select.value='public';select.dispatchEvent(new Event('change',{bubbles:true}));});await submit();expect(api.save).not.toHaveBeenCalled();expect(host.textContent).toContain('3 pedidos pendentes');await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='Confirmar alteração')!.click());expect(api.save).toHaveBeenCalledWith('s',{access_mode:'public',expected_revision:2,confirm_cancel_pending:true});expect(host.querySelector('select')!.value).toBe('public');expect(host.textContent).toContain('A configuração mudou');});

it('checks the UTF-8 limit before previewing a password change', async () => {
  await act(async () => root.render(h(SystemAccessSettings, {systemId: 's'})));
  const select = host.querySelector('select')!;
  await act(async () => {
    select.value = 'password';
    select.dispatchEvent(new Event('change', {bubbles: true}));
  });
  const input = host.querySelector<HTMLInputElement>('[type=password]')!;
  for (const length of [37, 36]) {
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'á'.repeat(length));
      input.dispatchEvent(new Event('input', {bubbles: true}));
    });
    await submit();
    if (length === 37) {
      expect(host.textContent).toContain('72 bytes');
      expect(api.preview).not.toHaveBeenCalled();
    }
  }
  expect(api.preview).toHaveBeenCalledTimes(1);
  expect(api.save).not.toHaveBeenCalled();
});

it('requests a fresh cancellation count after a failed confirmation', async () => {
  api.save.mockRejectedValueOnce(Error('Falha ao alterar'));
  await act(async () => root.render(h(SystemAccessSettings, {systemId: 's'})));
  await act(async () => {
    const select = host.querySelector('select')!;
    select.value = 'invite_only';
    select.dispatchEvent(new Event('change', {bubbles: true}));
  });
  await submit();
  await act(async () => [...host.querySelectorAll('button')].find(b => b.textContent === 'Confirmar alteração')!.click());
  expect(host.querySelector('[role=dialog]')).toBeNull();
  expect(host.textContent).toContain('Falha ao alterar');
  api.preview.mockResolvedValueOnce({pending_requests: 5});
  await submit();
  expect(host.textContent).toContain('5 pedidos pendentes');
  expect(api.save).toHaveBeenCalledTimes(1);
});
