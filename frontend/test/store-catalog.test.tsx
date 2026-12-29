// @vitest-environment jsdom
import {act,createElement as h} from 'react';import {createRoot} from 'react-dom/client';import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {StoreCatalog} from '../src/features/store/store-catalog';
const api=vi.hoisted(()=>({list:vi.fn(),read:vi.fn(),save:vi.fn(),action:vi.fn()}));
vi.mock('../src/api/store-administration',()=>({getStoreCatalog:api.list,getCatalogItem:api.read,saveCatalogItem:api.save,changeCatalogItem:api.action,getStoreItemImage:vi.fn().mockResolvedValue({url:null}),saveStoreTaxonomy:vi.fn(),deleteStoreTaxonomy:vi.fn(),uploadStoreImage:vi.fn(),deleteStoreImage:vi.fn(),copyStoreImage:vi.fn(),storeImageFileError:()=>null}));
vi.mock('../src/features/shell/modal',()=>({Modal:({children,actions}:any)=>h('div',{role:'dialog'},children,actions)}));
const item={id:'i',name:'Poção',description:null,item_type:'consumable',image_url:null,image_path:null,category_id:null,rarity_id:null,status:'active',revision:1};let host:HTMLDivElement,root:ReturnType<typeof createRoot>;
beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.clearAllMocks();api.list.mockResolvedValue({items:[item],taxonomy:[],total:1,page:1,page_size:20});api.read.mockResolvedValue(item);api.save.mockResolvedValue({status:'ok',item_id:'i'});host=document.createElement('div');document.body.append(host);root=createRoot(host);});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});
async function render(){await act(async()=>root.render(h(StoreCatalog,{systemId:'s'})));}
async function click(label:string){await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent===label||b.getAttribute('aria-label')===label)!.click());}
it('switches inventory and administrative list without losing filters',async()=>{await render();expect(host.textContent).toContain('Poção');await click('Listagem administrativa');expect(host.querySelector('table')).not.toBeNull();expect(api.list).toHaveBeenCalledWith('s',expect.objectContaining({page:1,page_size:20,status:'active'}));});
it('keeps a failed edit and sends its revision on retry',async()=>{api.save.mockRejectedValueOnce(Error('Conflito'));await render();await click('Editar Poção');await click('Salvar item');expect(host.textContent).toContain('Conflito');expect(host.querySelector('section[aria-label="Editar item"]')).not.toBeNull();await click('Salvar item');expect(api.save).toHaveBeenLastCalledWith('s','i',expect.objectContaining({expected_revision:1,name:'Poção'}));});
it('requires confirmation before archiving a referenced item',async()=>{await render();await click('Arquivar Poção');expect(api.action).not.toHaveBeenCalled();await click('Confirmar alteração');expect(api.action).toHaveBeenCalledWith('s','i','archive');});
