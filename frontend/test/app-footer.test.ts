import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppFooter } from '../src/features/shell/app-footer';

const route = vi.hoisted(() => ({ pathname: '/dashboard' as string | null }));
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname }));

afterEach(() => { route.pathname = '/dashboard'; });

describe('AppFooter context', () => {
  it.each([
    '/systems/demo/home/hero',
    '/systems/demo/home/hero/',
    '/systems/another-system/home/another-character',
  ])('omits the footer on the character home %s', (pathname) => {
    route.pathname = pathname;
    expect(renderToStaticMarkup(createElement(AppFooter))).toBe('');
  });

  it.each([null, '/'])('preserves the existing omission on %s', (pathname) => {
    route.pathname = pathname;
    expect(renderToStaticMarkup(createElement(AppFooter))).toBe('');
  });

  it.each([
    '/dashboard', '/friends', '/profile', '/players/hero', '/trading',
    '/account-settings', '/security', '/messages', '/privacidade', '/termos',
    '/dashboard/systems/new', '/dashboard/systems/demo/manage',
    '/systems/demo/characters', '/systems/demo/rooms', '/systems/demo/lobby-settings',
    '/systems/demo/home', '/systems/demo/home/', '/systems/demo/home/hero/extra',
    '/systems/demo/homepage/hero', '/systems//home/hero', '/systems/demo/home//',
    '/other/systems/demo/home/hero',
  ])('keeps the footer and document links on %s', (pathname) => {
    route.pathname = pathname;
    const html = renderToStaticMarkup(createElement(AppFooter));
    expect(html).toContain('<footer class="app-footer">');
    expect(html).toContain('aria-label="Informações legais"');
    expect(html).toContain('href="/privacidade"');
    expect(html).toContain('href="/termos"');
    expect(html).toContain('Uma ponte entre mestres, jogadores e histórias.');
  });
});
