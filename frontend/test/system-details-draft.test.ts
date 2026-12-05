// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SystemDetailsEditor } from '../src/features/system-management/system-details-editor';
const api=vi.hoisted(()=>({save:vi.fn()}));
vi.mock('../src/api',()=>({updateGameSystem:api.save,getGameSystemCoverUrl:()=>null,uploadGameSystemCover:vi.fn(),deleteGameSystemCover:vi.fn()}));
vi.mock('../src/features/system-creation/system-presentation-fields',()=>({SystemPresentationFields:()=>null}));
vi.mock('next/navigation',()=>({usePathname:()=>'/dashboard'}));
const system={id:'s',name:'Crônicas',description:null,is_public:true,play_mode:['text'] as ('text'|'voice')[],tags:[],cover_image_path:null,cover_focus_x:50,cover_focus_y:50};
let host:HTMLDivElement,root:ReturnType<typeof createRoot>;
beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);api.save.mockReset();host=document.createElement('div');document.body.append(host);root=createRoot(host)});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals()});
const edit=async(name:string)=>act(async()=>{const input=host.querySelector('input')!;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,name);input.dispatchEvent(new Event('input',{bubbles:true}))});
const submit=async()=>act(async()=>host.querySelector('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
describe('system details draft',()=>{
 it('marks changes and clears them only after a successful save',async()=>{api.save.mockResolvedValue({system:{...system,name:'Nova história'}});await act(async()=>root.render(createElement(SystemDetailsEditor,{system,section:'overview',onSaved:vi.fn()})));expect(host.textContent).not.toContain('Alterações não salvas');await edit('Nova história');expect(host.textContent).toContain('Alterações não salvas');await submit();expect(host.textContent).not.toContain('Alterações não salvas');expect(api.save).toHaveBeenCalledTimes(1)});
 it('keeps the draft marked after a save failure and clears it when reverted',async()=>{api.save.mockRejectedValue(new Error('Falha sintética'));await act(async()=>root.render(createElement(SystemDetailsEditor,{system,section:'overview',onSaved:vi.fn()})));await edit('Nova história');await submit();expect(host.textContent).toContain('Alterações não salvas');expect(host.textContent).toContain('Falha sintética');await edit(system.name);expect(host.textContent).not.toContain('Alterações não salvas')});
});
