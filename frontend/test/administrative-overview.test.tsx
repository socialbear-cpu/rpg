// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AdministrativeOverviewSection } from '../src/features/system-management/administrative-overview';
import { administrativeActionLabel } from '../src/features/system-management/administrative-labels';

const load = vi.hoisted(() => vi.fn());
vi.mock('../src/api/system-administration', () => ({ getAdministrativeOverview: load }));
vi.mock('../src/api', () => ({ getGameSystemCoverUrl: (path: string | null) => path && '/covers/' + path }));
vi.mock('../src/features/system-management/system-details-editor', () => ({
  SystemDetailsEditor: ({ section }: { section: string }) => h('input', { name: section }),
}));

const system = {
  id: 's1', slug: 'vale', name: 'Vale', description: 'Uma terra de gigantes', is_active: true, is_public: false,
  cover_image_path: 'vale.webp', cover_focus_x: 15, cover_focus_y: 70, tags: [{ slug: 'fantasia', label: 'Fantasia' }],
};
const empty = { counts: { members: 0, characters: 0, localities: 0 }, upcoming_events: [], activities: [], pending_configuration: [] };
const navigate = vi.fn();
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  load.mockReset();
  navigate.mockReset();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
const render = () => act(async () => root.render(h(AdministrativeOverviewSection, { system, onSaved: vi.fn(), onNavigate: navigate })));

it('labels member changes and keeps unknown audit codes out of the UI', () => {
  expect(administrativeActionLabel('set_member_status:suspended')).toBe('Suspendeu um membro');
  expect(administrativeActionLabel('set_member_role:mod')).toBe('Concedeu o cargo de moderador');
  expect(administrativeActionLabel('unknown')).toBe('Alteração administrativa');
});

it('shows system data and routes shortcuts through the guarded navigation callback', async () => {
  load.mockResolvedValue({
    counts: { members: 12, characters: 31, localities: 4 },
    upcoming_events: [{ id: 'e', title: 'Festa no vale', starts_at: '2027-01-05T15:00:00Z' }],
    activities: [{ id: 1, actor_name: 'Lia', action: 'save_location', occurred_at: '2026-12-06T14:00:00Z' }],
    pending_configuration: ['description'],
  });
  await render();
  expect(load).toHaveBeenCalledWith('s1');
  expect([...host.querySelectorAll('dd')].map(el => el.textContent)).toEqual(['12', '31', '4']);
  for (const label of ['Festa no vale', 'Lia', 'Salvou uma localidade', 'Adicione uma descrição ao sistema', 'Uma terra de gigantes', 'Fantasia', 'Privado', 'Ativo']) {
    expect(host.textContent).toContain(label);
  }
  expect(host.querySelector('img')?.getAttribute('src')).toBe('/covers/vale.webp');
  expect(host.querySelector('img')?.style.objectPosition).toBe('15% 70%');
  expect(host.querySelectorAll('time[datetime]')).toHaveLength(2);
  expect(host.querySelector('summary')?.textContent).toBe('Editar identidade e apresentação');
  for (const button of host.querySelectorAll<HTMLButtonElement>('nav button')) button.click();
  expect(navigate.mock.calls).toEqual([['localities'], ['people'], ['events']]);
});

it('keeps identity edits through loading, failure, and retry and distinguishes zero counts from unavailable data', async () => {
  let fail!: (error: Error) => void;
  load.mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; })).mockResolvedValue(empty);
  await render();
  expect(host.querySelector('[aria-label="Carregando visão geral…"]')).not.toBeNull();
  expect(host.querySelector('dd')).toBeNull();
  const editor = host.querySelector<HTMLInputElement>('details input[name=overview]')!;
  editor.value = 'Rascunho';
  await act(async () => fail(new Error('Sem conexão')));
  expect(host.querySelector('[role=alert]')?.textContent).toContain('Sem conexão');
  await act(async () => [...host.querySelectorAll('button')].find(button => button.textContent === 'Tentar novamente')!.click());
  expect(host.querySelector<HTMLInputElement>('details input')?.value).toBe('Rascunho');
  expect([...host.querySelectorAll('dd')].map(el => el.textContent)).toEqual(['0', '0', '0']);
  for (const label of ['Nenhum evento agendado', 'Nenhuma atividade recente', 'Nenhuma configuração pendente']) {
    expect(host.textContent).toContain(label);
  }
});
