// @vitest-environment jsdom
import{act,createElement as h}from'react';import{createRoot}from'react-dom/client';import{it,expect,vi,beforeEach,afterEach}from'vitest';import{SystemInvitations}from'../src/features/system-management/system-invitations';import{ManagementDraftsProvider}from'../src/features/system-management/management-drafts-provider';
const api=vi.hoisted(()=>({list:vi.fn(),create:vi.fn(),update:vi.fn(),revoke:vi.fn()}));vi.mock('../src/api/system-settings',()=>({getSystemInvitations:api.list,createSystemInvitation:api.create,updateSystemInvitation:api.update,revokeSystemInvitation:api.revoke}));vi.mock('../src/api/social',()=>({getMyFriends:async()=>({friends:[{user_id:'u',display_name:'Ana',username:'ana'}]})}));vi.mock('../src/features/shell/modal',()=>({Modal:({children,actions,onClose,title,open}:any)=>open?h('section',{role:'dialog','aria-label':title},h('button',{onClick:onClose},'Fechar'),children,actions):null}));
let host:HTMLDivElement,root:ReturnType<typeof createRoot>;beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.clearAllMocks();api.list.mockResolvedValue({invitations:[{id:'i',invitee_name:'Ana',status:'pending_recipient',revision:4,expires_at:'2050-01-01T00:00Z'}],total:1,page:1,page_size:20});host=document.createElement('div');document.body.append(host);root=createRoot(host);});afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});const click=(name:string)=>act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent===name)!.click());
it('confirms revocation and sends the observed invitation revision',async()=>{await act(async()=>root.render(h(SystemInvitations,{systemId:'s'})));await click('Revogar convite de Ana');expect(api.revoke).not.toHaveBeenCalled();await click('Confirmar revogação');expect(api.revoke).toHaveBeenCalledWith('s','i',4);});
it('protects the invitation draft when closing its editor',async()=>{await act(async()=>root.render(h(ManagementDraftsProvider,null,h(SystemInvitations,{systemId:'s'}))));await click('Convidar amigo');await act(async()=>{const select=[...host.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='u'))!;select.value='u';select.dispatchEvent(new Event('change',{bubbles:true}));});await click('Fechar');expect(host.querySelector('[aria-label="Alterações não salvas"]')).not.toBeNull();await click('Permanecer na página');expect([...host.querySelectorAll('select')].some(s=>s.value==='u')).toBe(true);});

it('searches recipients by name and resets pagination',async()=>{await act(async()=>root.render(h(SystemInvitations,{systemId:'s'})));api.list.mockResolvedValue({invitations:[],total:0,page:1,page_size:20});const input=host.querySelector<HTMLInputElement>('[aria-label="Buscar destinatário"]')!;expect(input).not.toBeNull();await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'Ana');input.dispatchEvent(new Event('input',{bubbles:true}));});await act(async()=>{await new Promise(resolve=>setTimeout(resolve,300));});expect(api.list).toHaveBeenLastCalledWith('s',expect.objectContaining({page:1,search:'Ana'}));});

it('protects edited hours even before the invitation recipient is selected', async () => {
  await act(async () => root.render(h(ManagementDraftsProvider, null, h(SystemInvitations, {systemId: 's'}))));
  await click('Convidar amigo');
  const hours = host.querySelector<HTMLInputElement>('input[type=number]')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(hours, '24');
    hours.dispatchEvent(new Event('input', {bubbles: true}));
  });
  await click('Fechar');
  expect(host.querySelector('[aria-label="Alterações não salvas"]')).not.toBeNull();
  await click('Permanecer na página');
  expect(hours.value).toBe('24');
  await click('Fechar');
  await click('Descartar alterações');
  expect(host.querySelector('[role=dialog]')).toBeNull();
  expect(api.create).not.toHaveBeenCalled();
});

it('cancels revocation without writing and keeps a failed edit open for retry', async () => {
  await act(async () => root.render(h(SystemInvitations, {systemId: 's'})));
  await click('Revogar convite de Ana');
  await click('Voltar');
  expect(api.revoke).not.toHaveBeenCalled();
  api.update.mockRejectedValueOnce(Error('Falha ao atualizar')).mockResolvedValueOnce({});
  await click('Alterar validade de Ana');
  await click('Salvar convite');
  expect(host.querySelector('[role=dialog]')?.textContent).toContain('Falha ao atualizar');
  await click('Salvar convite');
  expect(api.update).toHaveBeenLastCalledWith('s', 'i', 4, 168);
  expect(host.querySelector('[role=dialog]')).toBeNull();
});
