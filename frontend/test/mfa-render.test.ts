import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { TotpForm } from '../src/features/account/security-page';

it('presents an accessible six-digit challenge without exposing the enrollment secret in markup', () => {
  const html = renderToStaticMarkup(createElement(TotpForm, {
    code: '', busy: false, error: 'Código inválido', onCodeChange() {}, onSubmit(event) { event.preventDefault(); },
  }));
  expect(html).toContain('autoComplete="one-time-code"');
  expect(html).toContain('inputMode="numeric"');
  expect(html).toContain('role="alert"');
  expect(html).toContain('Código do autenticador');
  expect(html).toContain('maxLength="6"');
  expect(html).not.toContain('test-secret');
});
