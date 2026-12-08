// @vitest-environment jsdom
import {act,createElement as h} from 'react';import {createRoot} from 'react-dom/client';import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {ProgressionEditor} from '../src/features/experience/progression-editor';
const api=vi.hoisted(()=>({read:vi.fn(),preview:vi.fn(),publish:vi.fn()}));
vi.mock('../src/api/progression',()=>({getProgressionSettings:api.read,previewProgression:api.preview,publishProgression:api.publish}));
const settings={active_version:{id:'v',revision:1,rule:{mode:'linear',cost:100},created_at:'2026-12-07T12:00:00Z'},existing_characters:2};
let host:HTMLDivElement,root:ReturnType<typeof createRoot>;
beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.clearAllMocks();api.read.mockResolvedValue(settings);api.publish.mockResolvedValue({...settings,active_version:{...settings.active_version,id:'new',revision:2}});api.preview.mockResolvedValue({values:{level:3,xp_in_level:50,xp_to_next_level:50},levels:[{level:1,total_xp:0},{level:2,total_xp:100}],preserved_characters:2});host=document.createElement('div');document.body.append(host);root=createRoot(host);});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});
async function render(){await act(async()=>root.render(h(ProgressionEditor,{systemId:'s'})));}
async function click(text:string){await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent===text)!.click());}
async function edit(value:string){await act(async()=>{const field=host.querySelector<HTMLInputElement>('[aria-label="Custo por nível"]')!;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(field,value);field.dispatchEvent(new Event('input',{bubbles:true}));});}
it('simulates without publishing and shows the preservation policy',async()=>{await render();await click('Simular progressão');expect(api.preview).toHaveBeenCalledWith('s',expect.objectContaining({rule:{mode:'linear',cost:100}}));expect(api.publish).not.toHaveBeenCalled();expect(host.textContent).toContain('2 personagens existentes');expect(host.textContent).toContain('Nível 3');});
it('keeps a conflicting draft and publishes only for new characters',async()=>{api.publish.mockRejectedValueOnce(Error('A configuração mudou'));await render();await edit('200');await click('Publicar para novos personagens');expect(api.publish).toHaveBeenCalledWith('s',{rule:{mode:'linear',cost:200},expected_revision:1,application:'new_characters'});expect(host.textContent).toContain('A configuração mudou');expect(host.querySelector<HTMLInputElement>('[aria-label="Custo por nível"]')!.value).toBe('200');});
