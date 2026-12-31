import { expect, test } from '@playwright/test';
import type { SystemModulesInput } from '@rpg/contracts/http/system-modules';

const system = 'd2000000-0000-4000-8000-000000000001';

test('requires a new module preview after a paused encounter ends', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  let modules = { inventory: true, economy: true, store: true, trading: true, experience: true, daily_rewards: true,
    events: true, community: true, resources: true, abilities: true, effects: true, combat: true, npcs: true, missions: true };
  let encounterOpen = true;
  let revision = 1;
  let saved = 0;
  await page.route(new RegExp('/api/v1/owner/game-systems/' + system + '/settings/modules(?:/preview)?$'), async route => {
    const method = route.request().method();
    const input = method === 'GET' ? undefined : route.request().postDataJSON() as SystemModulesInput;
    if (input) {
      expect(input.expected_revision).toBe(revision);
      expect(input.modules).toMatchObject({ combat: saved === 1, missions: true, npcs: true });
    }
    const blocked = encounterOpen && input?.modules.combat === false;
    const reasons = blocked ? ['Encerre os encontros ativos ou pausados antes de desativar Combate.'] : [];
    const counts = { pending_trades: 0, active_events: 0, active_encounters: encounterOpen ? 1 : 0,
      active_npcs: 0, active_missions: 0, open_polls: 0, pending_milestones: 0 };
    if (method === 'PUT') {
      expect(blocked).toBe(false);
      saved++;
      modules = { ...modules, ...input!.modules };
      revision++;
    }
    return route.fulfill({ json: { modules: input?.modules ?? modules, revision, blocked, reasons, counts } });
  });

  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/dashboard/systems/' + system + '/manage#settings');
  const settings = page.getByRole('region', { name: 'Módulos do sistema' });
  const combat = settings.getByRole('checkbox', { name: 'Combate', exact: true });
  await expect(combat).toBeChecked();
  await expect(settings.getByRole('checkbox', { name: 'Chat', exact: true })).toBeDisabled();
  const commerce = settings.getByRole('group', { name: 'Inventário e comércio' });
  const inventory = commerce.getByRole('checkbox', { name: 'Inventário', exact: true });
  await inventory.press('Space');
  await expect(commerce.getByRole('status')).toContainText('Trocas exigem Inventário.');
  await expect(commerce.getByRole('checkbox', { name: 'Loja' })).toBeChecked();
  await inventory.press('Space');
  await expect(commerce).not.toContainText('Trocas exigem');
  await combat.uncheck();
  await expect(settings).toContainText('Desativar Combate');
  const preview = settings.getByRole('button', { name: 'Gerar prévia dos módulos', exact: true });
  await preview.click();
  await expect(settings.getByText('Encerre os encontros ativos ou pausados antes de desativar Combate.')).toBeVisible();
  expect(saved).toBe(0);
  encounterOpen = false;
  await preview.click();
  await expect(settings.getByText('Combinação válida. Confirme para aplicar.')).toBeVisible();
  expect(saved).toBe(0);
  await settings.getByRole('button', { name: 'Confirmar módulos', exact: true }).click();
  await expect(preview).toBeEnabled();
  await expect(combat).not.toBeChecked();
  expect(saved).toBe(1);
  await combat.check();
  await expect(settings).toContainText('Ativar Combate');
  await preview.click();
  const confirm = settings.getByRole('button', { name: 'Confirmar módulos', exact: true });
  await expect(confirm).toBeVisible();
  expect(saved).toBe(1);
  await confirm.click();
  await expect(preview).toBeEnabled();
  await expect(combat).toBeChecked();
  expect(saved).toBe(2);
  expect(await settings.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});
