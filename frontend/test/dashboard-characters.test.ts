// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MyCharacters } from '../src/features/dashboard/my-characters';
import { getSystemCharacters, type GameSystem, type SystemCharacter } from '../src/api';

vi.mock('../src/api', () => ({ getSystemCharacters: vi.fn(), getCharacterExperience: async () => ({ level: 4 }) }));
const load = vi.mocked(getSystemCharacters);
const systems = ['Orvalho', 'Sombra'].map(name => ({ id: name, name, slug: name, description: null, is_public: true })) satisfies GameSystem[];
const hero = (system: string): SystemCharacter => ({
  id: 'hero-' + system, game_system_id: system, character_name: 'Luz de ' + system, status: 'active', attributes: {},
});
let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  load.mockReset();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
async function render() {
  await act(async () => root.render(createElement(MyCharacters, { systems })));
}

it('combines campaigns, preserves their order and excludes foreign characters', async () => {
  let resolve!: (data: { characters: SystemCharacter[] }) => void;
  load.mockReturnValueOnce(new Promise(done => { resolve = done; }))
    .mockResolvedValueOnce({ characters: [hero('Orvalho'), hero('Sombra')] });
  await render();
  expect(load.mock.calls).toEqual([['Orvalho'], ['Sombra']]);
  await act(async () => resolve({ characters: [hero('Orvalho')] }));
  expect([...host.querySelectorAll('.character-card-system')].map(el => el.textContent)).toEqual(['Orvalho', 'Sombra']);
  expect([...host.querySelectorAll('.character-portal-button')].map(el => el.getAttribute('href'))).toEqual([
    '/systems/Orvalho/home/hero-Orvalho', '/systems/Sombra/home/hero-Sombra',
  ]);
  expect(host.querySelectorAll('.character-card-level')).toHaveLength(2);
});

it('keeps other campaigns usable on failure and retries', async () => {
  load.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ characters: [hero('Sombra')] })
    .mockResolvedValue({ characters: [] });
  await render();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('Orvalho');
  expect(host.textContent).toContain('Luz de Sombra');
  await act(async () => host.querySelector<HTMLButtonElement>('[role="alert"] button')!.click());
  expect(host.querySelector('[role="alert"]')).toBeNull();
  expect(host.textContent).toContain('Crie seu primeiro personagem');
});
