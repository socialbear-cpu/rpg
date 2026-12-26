import { expect, test } from '@playwright/test';
import type { ManagedEncounterEntity, RoomEncounterCommand, RoomEncounterState } from '@rpg/contracts/http/encounters';

const system = 'd2000000-0000-4000-8000-000000000001';
const table = 'd3000000-0000-4000-8000-000000000003';
const encounterId = 'd5000000-0000-4000-8000-000000000001';
const templateId = 'd5000000-0000-4000-8000-000000000002';
const timestamp = '2026-12-18T10:00:00Z';
const model = { id: templateId, name: 'Guardião', kind: 'creature' as const };

test('manages independent creature copies in an encounter', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/friends');
  const socialArt = page.locator('.friends-hero-art svg use');
  await expect.poll(() => socialArt.evaluate(element => (element as SVGUseElement).getBBox().width)).toBeGreaterThan(0);
  await page.goto(`/systems/${system}/characters`);
  await page.getByRole('button', { name: 'Criar novo personagem', exact: true }).click();
  await page.getByPlaceholder('Como seu personagem se chama?').fill('Mestre das criaturas');
  await page.getByRole('button', { name: 'Criar personagem', exact: true }).click();
  await page.getByRole('button', { name: 'Entrar com Mestre das criaturas' }).click();
  await expect(page).toHaveURL(/\/home\//);
  const voicePage = new URL(page.url());
  voicePage.searchParams.set('mode', 'voice');
  voicePage.searchParams.set('tableId', table);

  const entries: ManagedEncounterEntity[] = [];
  const encounter: NonNullable<RoomEncounterState['encounter']> = {
    id: encounterId, title: 'Guarda da passagem', status: 'active', revision: 1,
    started_at: timestamp, ended_at: null, active_entity: null, entities: entries, participants: [], history: [],
    combat: { mode: 'turns', initiative: 'none', round: 0, turn: 0, active_character_id: null },
  };
  const newId = () => `d6000000-0000-4000-8000-${String(entries.length + 1).padStart(12, '0')}`;
  let owner = true;
  await page.route(`**/game-systems/${system}/rooms/${table}/encounter`, async route => {
    if (route.request().method() === 'POST') {
      const command = route.request().postDataJSON() as RoomEncounterCommand;
      expect('expected_revision' in command && command.expected_revision).toBe(encounter.revision);
      if (command.action === 'spawn_entities') {
        expect(command.template_id).toBe(templateId);
        for (let index = 0; index < command.count; index++) {
          entries.push({
            ...model, id: newId(), description: 'Vigia a passagem.', image_url: null,
            private_notes: 'Chave escondida', template_id: templateId, template_revision: 1,
            sheet_publication_id: templateId, visibility: 'members', initiative: null, archived: false,
            profile: { resources: { energy: 4 } }, state: { attributes: {}, resources: { energy: { current: 4, maximum: 10 } } },
          });
        }
      } else if (command.action === 'update_entity') {
        const entity = entries.find(entry => entry.id === command.entity_id)!;
        entity.name = command.name;
        entity.profile = command.profile;
        entity.state.resources.energy!.current = command.profile.resources!.energy!;
      } else if (command.action === 'duplicate_entity') {
        const entity = entries.find(entry => entry.id === command.entity_id)!;
        entries.push({ ...structuredClone(entity), id: newId() });
      } else if (command.action === 'archive_entity') {
        entries.find(entry => entry.id === command.entity_id)!.archived = true;
      } else if (command.action === 'advance_combat') {
        encounter.combat!.round = 1;
        encounter.combat!.turn = 1;
        encounter.active_entity = entries.find(entry => !entry.archived)!.id;
      }
      encounter.revision++;
    }
    if (owner) return route.fulfill({
      json: { can_manage: true, room_open: true, candidates: [], encounter, entity_models: [model] },
    });
    const publicEntities = entries.filter(entry => !entry.archived).map(({ id, kind, name, description, image_url }) =>
      ({ id, kind, name, description, image_url }));
    return route.fulfill({ json: {
      can_manage: false, room_open: true, candidates: [], encounter: { ...encounter, entities: publicEntities },
    } });
  });
  await page.goto(voicePage.href);
  await page.getByText('Encontro', { exact: true }).click();
  const entities = page.getByRole('region', { name: 'NPCs e criaturas do encontro' });
  await entities.getByRole('spinbutton', { name: 'Quantidade', exact: true }).fill('2');
  await entities.getByRole('button', { name: 'Adicionar do modelo' }).click();
  await expect(entities.getByText('energy 4/10', { exact: true })).toHaveCount(2);
  await entities.getByRole('button', { name: 'Editar instância 1' }).click();
  await entities.getByLabel('Nome da instância').fill('Guardião cansado');
  await expect(entities.getByLabel(/JSON/)).toHaveCount(0);
  await entities.getByLabel('energy', {exact:true}).fill('1');
  await entities.getByRole('button', { name: 'Salvar instância' }).click();
  await expect(entities.getByText('energy 1/10', { exact: true })).toHaveCount(1);
  await expect(entities.getByText('energy 4/10', { exact: true })).toHaveCount(1);
  await entities.getByRole('button', { name: 'Duplicar instância 1' }).click();
  await expect(entities.getByText('energy 1/10', { exact: true })).toHaveCount(2);
  await entities.getByRole('button', { name: 'Arquivar instância 2' }).click();
  await expect(entities.getByText('Instância 2 · Arquivada')).toBeVisible();
  await page.getByRole('button', { name: 'Avançar turno' }).click();
  await expect(page.getByText('Rodada 1 · Turno 1 · Guardião cansado')).toBeVisible();

  owner = false;
  await page.reload();
  await page.getByText('Encontro', { exact: true }).click();
  await expect(entities.getByRole('listitem')).toHaveCount(2);
  await expect(entities.getByText('energy 1/10', { exact: true })).toHaveCount(0);
  await expect(entities.getByRole('button')).toHaveCount(0);
});
