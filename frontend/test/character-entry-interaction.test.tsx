// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSystemCharacter, getCharacterSheet, getGameSystems, getMySystemMemberships, getSystemCharacters } from '../src/api';
import { CharacterEntry } from '../src/features/characters/character-entry';

vi.mock('../src/features/shell/app-header', () => ({ AppHeader: () => null }));
vi.mock('../src/api', () => ({
  createSystemCharacter: vi.fn(),
  getCharacterExperience: vi.fn(),
  getCharacterSheet: vi.fn(),
  getGameSystems: vi.fn(),
  getMySystemMemberships: vi.fn(),
  getSystemCharacters: vi.fn(),
  requestSystemAccess: vi.fn(),
  respondToSocialInvitation: vi.fn(),
}));

const systemId = 'system-1';
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  vi.mocked(getMySystemMemberships).mockResolvedValue({ is_platform_admin: false, memberships: [] });
  vi.mocked(getSystemCharacters).mockResolvedValue({ characters: [] });
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

async function click(label: string) {
  const button = Array.from(host.querySelectorAll('button')).find((item) => item.textContent === label);
  expect(button).toBeDefined();
  await act(async () => button!.click());
}

describe('opening a published sheet for character creation', () => {
  it.each([
    { name: 'Sistema personalizado', label: 'Origem', failingRead: getCharacterSheet },
    { name: 'D&D', label: 'Classe', failingRead: getSystemCharacters },
  ])('offers a retry for $name and renders the published fields after recovery', async ({ name, label, failingRead }) => {
    vi.mocked(getGameSystems).mockResolvedValue({ systems: [{ id: systemId, name, slug: 'system', description: null, is_public: true }] });
    vi.mocked(getCharacterSheet).mockResolvedValue({ game_system_id: systemId, definition: { version: 1, steps: [{
      key: 'identity', label: 'Identidade', position: 0, components: [{
        key: 'identity_field', label, type: 'short_text', required: true, position: 0, width: 'full', show_on_card: false,
      }],
    }] } });
    vi.mocked(failingRead).mockRejectedValueOnce(new Error('Unavailable'));

    await act(async () => root.render(<CharacterEntry systemId={systemId} push={vi.fn()} />));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Não foi possível carregar a ficha');
    expect(host.querySelector('.character-gallery-create')).toBeNull();
    expect(createSystemCharacter).not.toHaveBeenCalled();

    await click('Tentar novamente');
    await click('Criar personagem');
    expect(host.querySelector('form')?.querySelector(`[aria-label="${label}"]`)).not.toBeNull();
  });
});
