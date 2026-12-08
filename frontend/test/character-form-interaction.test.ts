// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CharacterSheetDefinition } from '../src/api';
import { CharacterForm } from '../src/features/characters/character-form';

const definition: CharacterSheetDefinition = { version: 1, layout_mode: 'step_by_step', steps: [
  { key: 'identity', label: 'Identidade', position: 0, components: [
    { key: 'origin', label: 'Origem', type: 'single_select', presentation: 'cards', required: true, position: 0, width: 'full', show_on_card: true, options: [{ label: 'Mago' }, { label: 'Guerreiro' }] },
    { key: 'age', label: 'Idade', type: 'number', required: true, position: 1, width: 'half', show_on_card: false },
  ] },
  { key: 'story', label: 'História', position: 1, components: [
    { key: 'story', label: 'História pessoal', type: 'long_text', required: false, position: 0, width: 'full', show_on_card: false },
  ] },
] };
let root: Root, host: HTMLDivElement;
const submit = vi.fn(), cancel = vi.fn();
async function render(def = definition, saving = false, error: string | null = null) { await act(async () => root.render(createElement(CharacterForm, { definition: def, saving, error, onSubmit: submit, onCancel: cancel }))); }
async function input(label: string, value: string) {
  const node = label === 'name' ? host.querySelector<HTMLInputElement>('input[maxlength="80"]')! : host.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[aria-label="${label}"]`)!;
  await act(async () => { const proto = node instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', { bubbles: true })); });
}
async function click(text: string) { const button = [...host.querySelectorAll('button')].find(n => n.textContent === text || n.getAttribute('aria-label') === text)!; expect(button, text).toBeTruthy(); await act(async () => button.click()); }
async function send() { await act(async () => host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))); }
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.clearAllMocks(); host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

describe('character creation navigation and validation', () => {
  it('honors explicit stages, keeps whole configured stages and retains values on back/next', async () => {
    await render(); expect(host.querySelector('progress')).not.toBeNull(); expect(host.querySelector('[aria-label="Idade"]')).toBeNull();
    await input('name', 'Ayla'); await send();
    expect(host.textContent).toContain('Identidade'); expect(host.querySelector('[aria-label="Idade"]')).not.toBeNull();
    await click('Mago'); await input('Idade', '24'); await send(); await input('História pessoal', 'Uma jornada'); await click('Voltar');
    expect(host.querySelector<HTMLInputElement>('[aria-label="Idade"]')?.value).toBe('24');
    expect(host.querySelector('[aria-label="Mago"]')?.getAttribute('aria-checked')).toBe('true');
    await click('Voltar'); expect(host.querySelector<HTMLInputElement>('input[maxlength="80"]')?.value).toBe('Ayla');
    await send(); await send(); expect(host.querySelector<HTMLTextAreaElement>('[aria-label="História pessoal"]')?.value).toBe('Uma jornada');
    await send(); expect(host.textContent).toContain('Confira as informações'); await send();
    expect(submit).toHaveBeenCalledExactlyOnceWith('Ayla', { origin: 'Mago', age: 24, story: 'Uma jornada' });
  });

  it('shows all invalid fields beside their controls and blocks submission in single-page mode', async () => {
    await render({ ...definition, layout_mode: 'single_page' }); await send();
    const name = host.querySelector('input[maxlength="80"]')!;
    expect(name.getAttribute('aria-invalid')).toBe('true');
    const age = host.querySelector('[aria-label="Idade"]')!, choices = host.querySelector('[aria-label="Origem"]')!;
    for (const field of [name, age, choices]) {
      expect(field.getAttribute('aria-invalid')).toBe('true');
      const id = field.getAttribute('aria-describedby'); expect(id).toBeTruthy(); expect(host.querySelector(`[id="${id}"]`)?.textContent).toBeTruthy();
    }
    expect(submit).not.toHaveBeenCalled();
    await input('name', '  Ayla  '); await input('Idade', '0'); await click('Mago'); await send();
    expect(submit).toHaveBeenCalledExactlyOnceWith('Ayla', { origin: 'Mago', age: 0 });
  });

  it('validates only the current stage before moving forward', async () => {
    await render(); await send(); expect(submit).not.toHaveBeenCalled();
    await input('name', 'Ayla'); await send(); await send();
    expect(host.querySelector('[aria-label="Idade"]')?.getAttribute('aria-invalid')).toBe('true');
    expect(host.textContent).not.toContain('Confira as informações');
  });

  it('preserves the existing single-page default when layout mode is absent', async () => {
    const { layout_mode, ...legacy } = definition; await render(legacy);
    expect(host.querySelector('progress')).toBeNull(); expect(host.querySelector('[aria-label="Idade"]')).not.toBeNull();
    expect(host.querySelector('[aria-label="História pessoal"]')).not.toBeNull();
  });

  it('keeps filled values after a server error and ignores submits while saving', async () => {
    const single = { ...definition, layout_mode: 'single_page' as const }; await render(single);
    await input('name', 'Ayla'); await input('Idade', '24'); await click('Mago');
    await render(single, true); await send(); expect(submit).not.toHaveBeenCalled();
    await render(single, false, 'Servidor indisponível');
    expect(host.querySelector<HTMLInputElement>('[aria-label="Idade"]')?.value).toBe('24'); expect(host.textContent).toContain('Servidor indisponível');
    await send(); expect(submit).toHaveBeenCalledTimes(1);
  });

  it('keeps a conditional canvas with its composition, links its error and prunes hidden choices', async () => {
    const condition = { logic: 'all' as const, rules: [{ component_key: 'origin', operator: 'equals' as const, value: 'Mago' }] };
    const canvas: CharacterSheetDefinition = { ...definition, steps: [definition.steps[0]!, {
      key: 'magic', label: 'Magia', position: 1, elements: [{ key: 'legend', composition_key: 'magic', type: 'text', text: 'Composição original', x: 0, y: 0, width: 40, height: 20, rotation: 0 }], components: [
        { key: 'visual', label: 'Escolha visual', type: 'visual_composition', composition_key: 'magic', condition, required: false, position: 0, width: 'full', show_on_card: false },
        { key: 'spell', label: 'Feitiço', type: 'single_select', presentation: 'canvas', composition_key: 'magic', required: true, position: 1, width: 'full', show_on_card: false, options: [{ label: 'Fogo' }] },
      ],
    }] };
    await render(canvas); await input('name', 'Ayla'); await send(); await click('Mago'); await input('Idade', '24'); await send();
    expect(host.textContent).toContain('Composição original'); await send();
    const group = host.querySelector('[aria-label="Feitiço"]')!;
    expect(group.getAttribute('aria-invalid')).toBe('true');
    expect(host.querySelector(`[id="${group.getAttribute('aria-describedby')}"]`)?.textContent).toContain('Feitiço');
    await click('Feitiço: Fogo'); await click('Voltar'); await click('Guerreiro'); await send();
    expect(host.textContent).toContain('Confira as informações'); expect(host.textContent).not.toContain('Feitiço'); await send();
    expect(submit).toHaveBeenCalledExactlyOnceWith('Ayla', { origin: 'Guerreiro', age: 24 });
  });

  it('revalidates the full sheet from the summary and returns to the invalid stage', async () => {
    await render(); await input('name', 'Ayla'); await send(); await click('Mago'); await input('Idade', '24'); await send(); await send();
    const stricter = { ...definition, steps: definition.steps.map(step => ({ ...step, components: step.components.map(c => c.key === 'story' ? { ...c, required: true } : c) })) };
    await render(stricter); await send();
    expect(submit).not.toHaveBeenCalled();
    expect(host.querySelector('[aria-label="História pessoal"]')?.getAttribute('aria-invalid')).toBe('true');
    await input('História pessoal', 'Nova história'); await send(); await send();
    expect(submit).toHaveBeenCalledWith('Ayla', { origin: 'Mago', age: 24, story: 'Nova história' });
  });

  it('rejects whitespace-only or overlong names with a local message', async () => {
    await render({ version: 1, layout_mode: 'single_page', steps: [] });
    await input('name', '   '); await send(); expect(submit).not.toHaveBeenCalled();
    await input('name', 'a'.repeat(81)); await send(); expect(submit).not.toHaveBeenCalled();
    expect(host.textContent).toContain('80 caracteres');
  });

  it.each(['single_page', 'step_by_step'] as const)('preserves unconditional legacy elements beside a hidden composition in %s', async layout_mode => {
    const mixed: CharacterSheetDefinition = { version: 1, layout_mode, steps: [definition.steps[0]!, {
      key: 'guide', label: 'Orientações', position: 1,
      elements: [{ key: 'instructions', composition_key: 'instructions', type: 'text', text: 'Instruções permanentes', x: 0, y: 0, width: 80, height: 20, rotation: 0 }],
      components: [{ key: 'conditional', label: 'Somente magos', type: 'visual_composition', composition_key: 'magic', required: false, position: 0, width: 'full', show_on_card: false, condition: { logic: 'all', rules: [{ component_key: 'origin', operator: 'equals', value: 'Mago' }] } }],
    }] };
    await render(mixed);
    if (layout_mode === 'step_by_step') { await input('name', 'Ayla'); await send(); await click('Guerreiro'); await input('Idade', '24'); await send(); }
    expect(host.textContent).toContain('Instruções permanentes'); expect(host.textContent).not.toContain('Somente magos');
  });
});

it('can reach a later numeric dependency and preserves defaults while formulas are incomplete',async()=>{const def:CharacterSheetDefinition={version:1,layout_mode:'step_by_step',steps:[{key:'calc',label:'Cálculo',position:0,components:[{key:'bonus',label:'Bônus',type:'number',required:false,position:0,width:'full',show_on_card:false,formula:{kind:'field',key:'strength'}}]},{key:'numbers',label:'Números',position:1,components:[{key:'strength',label:'Força',type:'number',required:true,position:0,width:'full',show_on_card:false},{key:'age',label:'Idade',type:'number',required:false,position:1,width:'full',show_on_card:false,default_value:18}]}]};await render(def);await input('name','Ayla');await send();expect(host.textContent).toContain('Cálculo');await send();expect(host.querySelector('[aria-label="Força"]')).not.toBeNull();expect(host.querySelector<HTMLInputElement>('[aria-label="Idade"]')!.value).toBe('18');await input('Força','7');await send();await send();expect(submit).toHaveBeenCalledWith('Ayla',{strength:7,bonus:7,age:18});});
