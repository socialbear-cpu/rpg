import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MessagesLauncher } from '../src/features/messages/messages-launcher';

const route = vi.hoisted(() => ({ pathname: '/dashboard' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname, useRouter: () => ({ replace: vi.fn() }) }));

describe('global messages launcher', () => {
  it.each(['/dashboard', '/friends', '/systems/demo/characters', '/termos', '/security'])('offers the floating dialog trigger on %s', pathname => {
    route.pathname = pathname;
    const html = renderToStaticMarkup(createElement(MessagesLauncher));
    expect(html).toContain('class="messages-launcher"');
    expect(html).toContain('aria-label="Abrir mensagens"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('messages-launcher-mark');
    expect(html).not.toContain('>Mensagens</span>');
    expect(html).not.toContain('<dialog');
  });

  it('does not show messaging on the login screen', () => {
    route.pathname = '/';
    expect(renderToStaticMarkup(createElement(MessagesLauncher))).toBe('');
  });
});
