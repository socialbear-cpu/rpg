import { expect, test } from '@playwright/test';

const system = 'd2000000-0000-4000-8000-000000000001';
const subject = 'd4000000-0000-4000-8000-000000000001';
const character = 'd4000000-0000-4000-8000-000000000002';

test('filters the campaign audit by resource and affected account', async ({ page, request }) => {
  expect((await request.post('http://127.0.0.1:41901/__qa/administration/reset')).ok()).toBe(true);
  await page.route(new RegExp('/api/v1/owner/game-systems/' + system + '/settings/audit(?:\\?|$)'), route => {
    const query = new URL(route.request().url()).searchParams;
    const entries = query.get('resource_type') === 'character' && query.get('subject_user_id') === subject
      ? [{
        id: '89', occurred_at: '2026-12-19T12:00:00Z', actor_user_id: null, actor_name: 'Mestre',
        subject_user_id: subject, action: 'edit_character_field', resource_type: 'character', resource_id: character, format_version: 1,
        changes: { before: { revision: 1 }, after: { revision: 2, field_key: 'keeper_note' }, fields_changed: ['revision', 'field_key'] },
      }] : [];
    return route.fulfill({ json: { entries, total: entries.length, page: 1, page_size: 20 } });
  });
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill('qa@example.invalid');
  await page.getByLabel('Senha', { exact: true }).fill('Synthetic-test-2026!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/dashboard/systems/' + system + '/manage#settings');
  const audit = page.getByRole('region', { name: 'Auditoria administrativa' });
  await expect(audit.getByText('Nenhum registro encontrado.')).toBeVisible();
  await audit.getByRole('combobox', { name: 'Tipo de recurso' }).selectOption('character');
  await audit.getByLabel('ID da pessoa afetada').fill(subject);
  await audit.getByRole('button', { name: 'Filtrar auditoria' }).click();
  await expect(audit.getByText('Pessoa afetada · ' + subject)).toBeVisible();
  await expect(audit.getByText('edit_character_field', { exact: false })).toBeVisible();
  await audit.getByText('Campos alterados · revision, field_key').click();
  await expect(audit.locator('pre')).toContainText('"keeper_note"');
});
