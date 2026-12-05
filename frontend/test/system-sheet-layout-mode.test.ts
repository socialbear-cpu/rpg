// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { SystemSheetEditor } from '../src/features/system-creation/system-sheet-editor';

const mocks = vi.hoisted(() => ({ read: vi.fn(), save: vi.fn() }));
vi.mock('../src/api', () => ({ getCharacterSheet: mocks.read, updateGameSystemCharacterSheet: mocks.save }));
vi.mock('../src/features/system-creation/character-sheet-builder', () => ({ CharacterSheetBuilder: () => createElement('div', null, 'Ficha personalizada') }));
vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }));

describe('sheet layout mode preservation', () => {
  it.each(['single_page', 'step_by_step', undefined] as const)('preserves the configured creation mode when saving (%s)', async mode => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); mocks.read.mockReset(); mocks.save.mockReset();
    const definition = { version: 1, ...(mode ? { layout_mode: mode } : {}), steps: [{ key: 'identity', label: 'Identidade', position: 0, components: [{ key: 'history', type: 'long_text', label: 'História', required: false, position: 0, width: 'full', show_on_card: false }] }] };
    mocks.read.mockResolvedValue({ definition }); mocks.save.mockResolvedValue({});
    const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
    try {
      await act(async () => root.render(createElement(SystemSheetEditor, { systemId: 'system', systemName: 'Crônicas' })));
      const button = [...host.querySelectorAll('button')].find(b => b.textContent === 'Salvar ficha')!;
      await act(async () => button.click());
      expect(mocks.save).toHaveBeenCalledExactlyOnceWith('system', expect.objectContaining({ layout_mode: mode ?? 'single_page' }));
      expect(mocks.save.mock.calls[0]![1].steps[0].components).toEqual(definition.steps[0]!.components);
    } finally { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); }
  });
});
