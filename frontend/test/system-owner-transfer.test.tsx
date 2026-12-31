// @vitest-environment jsdom
import{act,createElement as h}from'react';import{createRoot}from'react-dom/client';import{it,expect,vi,beforeEach,afterEach}from'vitest';import{SystemOwnerTransfer}from'../src/features/system-management/system-owner-transfer';
const api=vi.hoisted(()=>({read:vi.fn(),email:vi.fn()}));vi.mock('../src/api/system-owner-transfer',()=>({getSystemOwnerTransfer:api.read}));vi.mock('../src/supabase-auth',()=>({sendAccountConfirmationEmail:api.email}));let host:HTMLDivElement,root:ReturnType<typeof createRoot>;beforeEach(()=>{HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.clearAllMocks();api.email.mockResolvedValue(undefined);api.read.mockResolvedValue({is_owner:true,pending:null,candidates:[{user_id:'u',display_name:'Destino'}]});host=document.createElement('div');document.body.append(host);root=createRoot(host);});afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});
it('requires confirmation then reuses the email action without changing owner',async()=>{await act(async()=>root.render(h(SystemOwnerTransfer,{systemId:'s'})));const select=host.querySelector('select')!;await act(async()=>{select.value='u';select.dispatchEvent(new Event('change',{bubbles:true}));});await act(async()=>host.querySelector('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));expect(api.email).not.toHaveBeenCalled();expect(document.body.textContent).toContain('O destinatário precisará aceitar');await act(async()=>Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Confirmar por e-mail')!.click());expect(api.email).toHaveBeenCalledWith({kind:'request-transfer',systemId:'s',targetUserId:'u'});});
it('global administrator can inspect but cannot request takeover',async()=>{api.read.mockResolvedValue({is_owner:false,pending:null,candidates:[]});await act(async()=>root.render(h(SystemOwnerTransfer,{systemId:'s'})));expect(host.querySelector('form')).toBeNull();expect(host.textContent).toContain('Somente o titular atual');});

it('clears a failed cancellation on return and confirms only the pending transfer', async () => {
  api.read.mockResolvedValue({ is_owner: true, pending: { id: 't', target_name: 'Destino' }, candidates: [] });
  api.email.mockRejectedValueOnce(new Error('Falha de envio'));
  await act(async () => root.render(h(SystemOwnerTransfer, { systemId: 's' })));
  const click = (name: string) => act(async () => {
    Array.from(document.querySelectorAll('button')).find(b => b.textContent === name)!.click();
  });
  await click('Cancelar pedido de transferência');
  await click('Voltar');
  expect(api.email).not.toHaveBeenCalled();
  await click('Cancelar pedido de transferência');
  await click('Confirmar por e-mail');
  expect(document.querySelector('dialog [role=alert]')?.textContent).toBe('Falha de envio');
  await click('Voltar');
  expect(host.textContent).not.toContain('Falha de envio');
  await click('Cancelar pedido de transferência');
  await click('Confirmar por e-mail');
  expect(api.email).toHaveBeenLastCalledWith({ kind: 'cancel-transfer', transferId: 't' });
  expect(host.textContent).toContain('Link enviado');
});
