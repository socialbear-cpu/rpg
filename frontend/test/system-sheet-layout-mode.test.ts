// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { SystemSheetEditor } from '../src/features/system-creation/system-sheet-editor';

const mocks = vi.hoisted(() => ({ read: vi.fn(), save: vi.fn() }));
vi.mock('../src/api/sheets', () => ({ getSheetDraft: mocks.read, saveSheetDraft: mocks.save }));
vi.mock('../src/features/system-creation/professional-sheet-builder', () => ({ ProfessionalSheetBuilder: () => createElement('div', null, 'Ficha personalizada') }));
vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }));

describe('sheet layout mode preservation', () => {
  it.each(['single_page', 'step_by_step', undefined] as const)('preserves the configured creation mode when saving (%s)', async mode => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); mocks.read.mockReset(); mocks.save.mockReset();
    const definition = { version: 1, ...(mode ? { layout_mode: mode } : {}), steps: [{ key: 'identity', label: 'Identidade', position: 0, components: [{ key: 'history', type: 'long_text', label: 'História', required: false, position: 0, width: 'full', show_on_card: false }] }] };
    mocks.read.mockResolvedValue({ definition,revision:1,published_id:'p' }); mocks.save.mockImplementation(async(_id,definition)=>({definition,revision:3,published_id:'p'}));
    const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
    try {
      await act(async () => root.render(createElement(SystemSheetEditor, { systemId: 'system', systemName: 'Crônicas' })));
      const button = [...host.querySelectorAll('button')].find(b => b.textContent === 'Salvar rascunho')!;
      await act(async () => button.click());
      expect(mocks.save).toHaveBeenCalledExactlyOnceWith('system', expect.objectContaining({ layout_mode: mode ?? 'single_page' }),1);
      expect(mocks.save.mock.calls[0]![1].steps[0].components).toEqual(definition.steps[0]!.components);
    } finally { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); }
  });
});
