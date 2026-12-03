import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BifrostLoading } from '../src/features/loading/bifrost-loading';
import { SystemsSection } from '../src/features/dashboard/systems-section';
import { Dashboard } from '../src/features/dashboard/dashboard';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push() {}, replace() {} }),
}));

describe('loading skeletons', () => {
  it.each(['screen', 'panel', 'inline'] as const)('keeps the %s loading description accessible without rendering text that can flash', variant => {
    const html = renderToStaticMarkup(createElement(BifrostLoading, { variant, label: 'Carregando conteúdo' }));
    expect(html).toContain('aria-label="Carregando conteúdo"');
    expect(html.replace(/<[^>]*>/g, '')).not.toContain('Carregando conteúdo');
  });
  it.each(['screen', 'panel'] as const)('reserves content with decorative placeholders for %s loads', variant => {
    const html = renderToStaticMarkup(createElement(BifrostLoading, { variant, label: 'Carregando conteúdo' }));
    expect(html).toContain('loading-skeleton');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('role="status"');
    expect(html).toContain('Carregando conteúdo');
    expect(html).not.toContain('<button');
    expect(html).not.toContain('<canvas');
  });

  it('keeps inline feedback compact', () => {
    const html = renderToStaticMarkup(createElement(BifrostLoading, { variant: 'inline', label: 'Salvando' }));
    expect(html).toContain('Salvando');
    expect(html).toContain('loading-inline-placeholder');
    expect(html).not.toContain('loading-skeleton-card');
  });

  it('shows system card placeholders instead of the empty state while fetching', () => {
    const html = renderToStaticMarkup(createElement(SystemsSection, {
      systems: [], loading: true, error: null, onCreate() {}, onEnter() {},
    }));
    expect(html).toContain('worlds-skeletons');
    expect(html).not.toContain('worlds-empty');
  });

  it('keeps the dashboard structure in place while the profile is loading', () => {
    const html = renderToStaticMarkup(createElement(Dashboard, { loadingProfile: true, onLogout() {} }));
    expect(html).toContain('worlds-welcome');
    expect(html).toContain('runic-carousel');
    expect(html).toContain('worlds-skeletons');
    expect(html).toContain('inert=""');
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('Olá, Jogador!');
  });
});
