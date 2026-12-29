// @vitest-environment jsdom
import {act,createElement as h} from 'react';import {createRoot} from 'react-dom/client';import {beforeEach,afterEach,it,expect,vi} from 'vitest';import {StoreOffers,StoreEconomy} from '../src/features/store/store-economy';
const api=vi.hoisted(()=>({offers:vi.fn(),save:vi.fn(),adjust:vi.fn(),currency:vi.fn(),transactions:vi.fn()}));
vi.mock('../src/api/store-administration',()=>({getStoreOffers:api.offers,saveStoreOffer:api.save,adjustStoreStock:api.adjust,getStoreCatalog:vi.fn().mockResolvedValue({items:[],total:0}),getStoreCurrency:api.currency,getStoreTransactions:api.transactions}));
vi.mock('../src/features/shell/modal',()=>({Modal:({children,actions}:any)=>h('div',{role:'dialog'},children,actions),closeOnBackdrop:vi.fn(),trapDialogFocus:vi.fn()}));
const offer={id:'o',item_id:'i',item_name:'Poção',price:10,is_available:true,stock_remaining:1,promotional_price:null,promotion_starts_at:null,promotion_ends_at:null,revision:1};let host:HTMLDivElement,root:ReturnType<typeof createRoot>;
beforeEach(()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.clearAllMocks();api.offers.mockResolvedValue({offers:[offer],total:1,page:1,page_size:20});api.save.mockResolvedValue({status:'ok'});host=document.createElement('div');document.body.append(host);root=createRoot(host);});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals();});
async function click(text:string){await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent===text)!.click());}
it('shows finite stock and preserves promotion drafts when their save conflicts',async()=>{await act(async()=>root.render(h(StoreOffers,{systemId:'s'})));expect(host.textContent).toContain('1 em estoque');await click('Estoque e promoção de Poção');api.save.mockRejectedValueOnce(Error('Conflito'));await click('Salvar estoque e promoção');expect(host.textContent).toContain('Conflito');expect(host.querySelector('section[aria-label="Estoque e promoção de Poção"]')).not.toBeNull();expect(api.save).toHaveBeenCalledWith('s','o',expect.objectContaining({stock_remaining:1,expected_revision:1,price:10}));});

it('shows previous and next stock, distinguishing unlimited, zero and missing snapshots',async()=>{
 api.currency.mockResolvedValue({currency_name:'Ouro',currency_image_url:null});
 const base={occurred_at:'2026-12-08T10:00:00Z',type:'stock_adjustment',character_name:null,item_name:'Poção',quantity:null,amount:null};
 api.transactions.mockResolvedValue({transactions:[{...base,id:'a',previous_stock:null,next_stock:0},{...base,id:'b',previous_stock:0,next_stock:null},{...base,id:'c'}],total:3,page:1,page_size:20});
 await act(async()=>root.render(h(StoreEconomy,{systemId:'s'})));
 const rows=[...host.querySelectorAll('.admin-list li')];
 expect(rows[0]?.textContent).toContain('Estoque anterior: Ilimitado');expect(rows[0]?.textContent).toContain('Estoque posterior: 0');
 expect(rows[1]?.textContent).toContain('Estoque anterior: 0');expect(rows[1]?.textContent).toContain('Estoque posterior: Ilimitado');
 expect(rows[2]?.textContent).toContain('Saldos de estoque indisponíveis');expect(rows[2]?.textContent).not.toContain('Ilimitado');
});