import { expect, test } from '@playwright/test';
import type { LocalityMapRoom, LocalityNavigationInput } from '@rpg/contracts/http/locality-navigation';
import type { LobbyRoom } from '@rpg/contracts/http/system-lobby';

const system = 'd2000000-0000-4000-8000-000000000001';
const square = 'd3000000-0000-4000-8000-000000000001';
const pass = 'd3000000-0000-4000-8000-000000000002';
const refuge = 'd3000000-0000-4000-8000-000000000003';

function place(id: string, name: string): LocalityMapRoom {
  return { id, name, parent_id: null, secret: false, minimum_level: null, entry_mode: 'free',
    entry_status: null, map_x: null, map_y: null, connections: [], revision: 0, archived: false };
}

test('edits a sublocality and travels through a visible route', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  const plaza = { ...place(square, 'Praça da fronteira'), map_x: 25, map_y: 60, connections: [pass] };
  let crossing = place(pass, 'Passagem da serra');
  const hidden = { ...place(refuge, 'Refúgio secreto'), secret: true };
  let current: string | null = null;
  const movements: string[] = [];

  await page.route(new RegExp('/api/v1/(?:owner/)?game-systems/' + system + '/(?:characters/[^/]+/)?locality-navigation(?:/|$)'), async route => {
    const { pathname } = new URL(route.request().url());
    const method = route.request().method();
    if (method === 'PUT') {
      expect(pathname.endsWith('/' + pass)).toBe(true);
      const { expected_revision, ...input } = route.request().postDataJSON() as LocalityNavigationInput;
      expect(expected_revision).toBe(0);
      expect(input).toEqual({ parent_id: square, connections: [refuge], entry_mode: 'connected',
        secret: false, minimum_level: 1, map_x: 75, map_y: 35 });
      crossing = { ...crossing, ...input, revision: 1 };
      return route.fulfill({ json: { status: 'ok', id: pass, revision: 1 } });
    }
    if (method === 'POST') {
      const { room_id } = route.request().postDataJSON() as { room_id: string };
      movements.push(room_id);
      current = room_id;
      return route.fulfill({ json: { status: 'ok', room_id } });
    }
    const rooms = pathname.includes('/owner/') ? [plaza, crossing, hidden] : [
      { ...plaza, secret: null, entry_status: 'ok' },
      { ...crossing, secret: null, connections: [], entry_status: current === null ? 'route_required' : 'ok' },
    ];
    return route.fulfill({ json: { status: 'ok', rooms, current_room_id: current } });
  });
  await page.route(new RegExp('/api/v1/game-systems/' + system + '/characters/[^/]+/lobby(?:\\?|$)'), route => {
    const rooms: LobbyRoom[] = [plaza, crossing].map(room => ({
      chat: { id: room.id, name: room.name, game_system_id: system, description: null, status: 'active',
        created_at: '2026-12-19T13:00:00Z', max_players: null, player_count: 0,
        permissions: { view: true, enter: true, write: true }, is_member: current === room.id,
        has_player_seat: current === room.id, can_manage: false },
      kind: 'locality', featured: false, host_name: 'Mestre',
    }));
    return route.fulfill({ json: { can_manage: false, rooms, messages: [] } });
  });

  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/dashboard/systems/' + system + '/manage#localities');
  await page.getByRole('button', { name: 'Editar mapa', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Editar mapa de localidades' });
  await editor.getByRole('combobox', { name: 'Localidade para editar' }).selectOption(pass);
  await editor.getByRole('combobox', { name: 'Região superior' }).selectOption(square);
  await editor.getByRole('listbox', { name: 'Rotas de saída' }).selectOption(refuge);
  await editor.getByRole('combobox', { name: 'Deslocamento' }).selectOption('connected');
  await editor.getByLabel('Nível mínimo').fill('1');
  await editor.getByLabel('Horizontal (0–100)').fill('75');
  await editor.getByLabel('Vertical (0–100)').fill('35');
  const save = editor.getByRole('button', { name: 'Salvar navegação' });
  await save.click();
  await expect(save).toBeDisabled();
  await editor.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(editor).toBeHidden();

  await page.goto('/systems/' + system + '/characters');
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Explorador');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Explorador' }).click();
  await expect(page).toHaveURL(/\/home\//);
  const openMap = page.getByRole('button', { name: 'Mapa de localidades', exact: true });
  const map = page.getByRole('dialog', { name: 'Mapa de localidades' });
  await openMap.click();
  const select = map.getByRole('combobox', { name: 'Localidade no mapa' });
  await select.selectOption(pass);
  await expect(map.getByRole('button', { name: 'Deslocar para Passagem da serra' })).toBeDisabled();
  await expect(map.getByText('Acesse por uma rota a partir da posição atual.')).toBeVisible();
  await expect(map.getByRole('option', { name: 'Refúgio secreto' })).toHaveCount(0);
  await select.selectOption(square);
  await map.getByRole('button', { name: 'Deslocar para Praça da fronteira' }).click();
  await expect(map).toBeHidden();

  await openMap.click();
  await expect(map.getByText('Posição atual · Praça da fronteira')).toBeVisible();
  await select.selectOption(pass);
  await expect(map.getByRole('button', { name: 'Região · Praça da fronteira' })).toBeVisible();
  await map.getByRole('button', { name: 'Deslocar para Passagem da serra' }).click();
  await expect(map).toBeHidden();
  expect(movements).toEqual([square, pass]);
  await openMap.click();
  await expect(map.getByText('Posição atual · Passagem da serra')).toBeVisible();
});
