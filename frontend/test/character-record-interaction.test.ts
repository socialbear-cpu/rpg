// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { CharacterRecord } from '../src/features/characters/character-record';
import type { CharacterInventory } from '../src/api';
vi.mock('next/navigation', () => ({ usePathname: () => '/systems/s/home/c' }));
let host: HTMLDivElement, root: Root;
const character = { id: 'c', game_system_id: 's', character_name: 'Ayla', attributes: {}, status: 'active' as const };
const props = { character, definition: { version: 1 as const, steps: [{ key: 'sheet', label: 'Ficha', position: 0, components: [], elements: [{ key: 'art', type: 'text' as const, text: 'Composição personalizada', x: 0, y: 0, width: 80, height: 20, rotation: 0 }] }] }, experience: { level: 3, total_xp: 120, xp_in_level: 20, xp_to_next_level: 80 }, inventory: null, activeTab: 'sheet' as const, onTabChange: vi.fn(), loading: false, sheetError: null, inventoryError: null, onRefresh: vi.fn(), onClose: vi.fn() };
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); host=document.createElement('div');document.body.append(host);root=createRoot(host); });
afterEach(() => { act(()=>root.unmount());host.remove();vi.unstubAllGlobals(); });
describe('character record presentation',()=>{
  it('searches inventory items without inventing categories and hides unrelated details',()=>{
    const inventory:CharacterInventory={character:{id:'c',game_system_id:'s',character_name:'Ayla'},stacks:[{stack_id:'potion',item_id:'p',item_name:'Poção de cura',description:'Recuperação',item_type:'misc',quantity:3,rules_data:{category:'Alquimia'},metadata:{}},{stack_id:'relic',item_id:'r',item_name:'Relíquia solar',description:'Uma lembrança',item_type:'misc',quantity:1,rules_data:{category:'Relíquias'},metadata:{}}]};
    act(()=>root.render(createElement(CharacterRecord,{...props,inventory,activeTab:'inventory'})));
    const search=host.querySelector<HTMLInputElement>('input[type="search"]')!;expect(search).not.toBeNull();
    act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(search,'pocao');search.dispatchEvent(new Event('input',{bubbles:true}));});
    expect(host.querySelectorAll('.character-record-item')).toHaveLength(1);expect(host.textContent).toContain('Poção de cura');expect(host.querySelector('.character-record-item-name')?.textContent).not.toContain('Relíquia');
    act(()=>host.querySelector<HTMLButtonElement>('.character-record-item')!.click());expect(host.querySelector('aside')?.textContent).toContain('Recuperação');
    act(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(search,'inexistente');search.dispatchEvent(new Event('input',{bubbles:true}));});
    expect(host.querySelector('aside')).toBeNull();expect(host.textContent).toContain('Nenhum item encontrado');
    act(()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='Limpar filtros')!.click());expect(host.querySelectorAll('.character-record-item')).toHaveLength(2);
    const categories=[...host.querySelectorAll('select option')].map(o=>o.textContent);expect(categories).toEqual(['Todas as categorias','Alquimia','Relíquias']);
    const category=host.querySelector('select')!;act(()=>{Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value')!.set!.call(category,'Relíquias');category.dispatchEvent(new Event('change',{bubbles:true}));});expect(host.querySelectorAll('.character-record-item')).toHaveLength(1);expect(host.querySelector('.character-record-item-name')?.textContent).toBe('Relíquia solar');
  });
  it('keeps modal closing outside the embedded record without a duplicate back button',()=>{act(()=>root.render(createElement(CharacterRecord,{...props,embedded:true})));expect(host.querySelector('.character-record-back')).toBeNull();expect(host.querySelector('.character-record-refresh')).not.toBeNull();});
  it('uses remaining XP to calculate true progress to the next level',()=>{act(()=>root.render(createElement(CharacterRecord,props)));const progress=host.querySelector('progress')!;expect(progress).not.toBeNull();expect(progress.value).toBe(20);expect(progress.max).toBe(100);expect(host.textContent).toContain('20 / 100 XP');});
  it('can enlarge a composition without hiding its initial presentation',()=>{act(()=>root.render(createElement(CharacterRecord,props)));expect(host.textContent).toContain('Composição personalizada');const button=[...host.querySelectorAll('button')].find(b=>b.textContent==='Ampliar composição')!;expect(button).toBeTruthy();act(()=>button.click());expect(button.getAttribute('aria-expanded')).toBe('true');act(()=>button.click());expect(button.getAttribute('aria-expanded')).toBe('false');});
});
