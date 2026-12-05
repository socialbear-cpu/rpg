import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { StatusNotice } from '../src/features/shell/status-notice';

describe('StatusNotice', () => {
  it('renders success as a polite status without additional markup', () => {
    expect(renderToStaticMarkup(createElement(StatusNotice, { message: 'Configuração salva.', isError: false })))
      .toBe('<p class="notice" role="status" aria-live="polite">Configuração salva.</p>');
  });

  it('preserves polite status semantics when the message has error styling', () => {
    expect(renderToStaticMarkup(createElement(StatusNotice, { message: 'Não foi possível salvar.', isError: true })))
      .toBe('<p class="notice error" role="status" aria-live="polite">Não foi possível salvar.</p>');
  });

  it.each([null, ''])('does not render an empty status for %j', (message) => {
    expect(renderToStaticMarkup(createElement(StatusNotice, { message, isError: true }))).toBe('');
  });

  it('preserves whitespace rather than changing the message', () => {
    expect(renderToStaticMarkup(createElement(StatusNotice, { message: '  ', isError: false })))
      .toBe('<p class="notice" role="status" aria-live="polite">  </p>');
  });

  it('renders message content as escaped text', () => {
    expect(renderToStaticMarkup(createElement(StatusNotice, { message: '<img src=x onerror=alert(1)> &', isError: true })))
      .toBe('<p class="notice error" role="status" aria-live="polite">&lt;img src=x onerror=alert(1)&gt; &amp;</p>');
  });
});
