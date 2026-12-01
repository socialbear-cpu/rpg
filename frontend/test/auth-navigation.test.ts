import { expect, it } from 'vitest';
import { safeAuthReturnPath } from '../src/auth-navigation';

it.each(['//evil.invalid', '/\t/evil.invalid', '/\n/evil.invalid', '/\\evil.invalid', 'https://evil.invalid', 'javascript:alert(1)', null])('rejects external or malformed MFA return destination %j', (value) => {
  expect(safeAuthReturnPath(value, 'https://rpg.example')).toBe('/dashboard');
});
it('preserves an internal return path and its query', () => {
  expect(safeAuthReturnPath('/account-settings?from=email#confirm', 'https://rpg.example')).toBe('/account-settings?from=email#confirm');
});
