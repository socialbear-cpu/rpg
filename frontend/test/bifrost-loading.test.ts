import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLoadingController } from '../src/features/loading/loading-controller.js';
import { BifrostLoading } from '../src/features/loading/bifrost-loading.js';

afterEach(() => vi.useRealTimers());

describe('Bifrost screen loading', () => {
  it('does not flash for a request completed within 300 ms', () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    const controller = createLoadingController(changed);
    const finish = controller.begin('Carregando ficha');
    vi.advanceTimersByTime(200);
    finish();
    vi.runAllTimers();
    expect(changed).not.toHaveBeenCalled();
    controller.dispose();
  });

  it('waits for concurrent requests and completes the departure before hiding', () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    const controller = createLoadingController(changed);
    const first = controller.begin('Carregando sistema');
    const second = controller.begin('Carregando ficha');
    vi.advanceTimersByTime(300);
    expect(changed).toHaveBeenLastCalledWith({ phase: 'travelling', label: 'Carregando ficha' });
    first(); first();
    expect(changed).toHaveBeenLastCalledWith({ phase: 'travelling', label: 'Carregando ficha' });
    second();
    expect(changed).toHaveBeenLastCalledWith({ phase: 'departing', label: 'Carregando ficha' });
    vi.advanceTimersByTime(159);
    expect(changed.mock.lastCall?.[0].phase).toBe('departing');
    vi.advanceTimersByTime(1);
    expect(changed.mock.lastCall?.[0].phase).toBe('hidden');
    controller.dispose();
  });

  it('resumes when another load starts during departure and cancels all timers on dispose', () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    const controller = createLoadingController(changed);
    const finish = controller.begin('Carregando');
    vi.advanceTimersByTime(300); finish();
    controller.begin('Abrindo perfil');
    vi.advanceTimersByTime(160);
    expect(changed).toHaveBeenLastCalledWith({ phase: 'travelling', label: 'Abrindo perfil' });
    controller.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('releases the interface immediately after the last request with reduced motion', () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    let reducedMotion = false;
    const controller = createLoadingController(changed, () => reducedMotion);
    const first = controller.begin('Perfil');
    const second = controller.begin('Sistemas');
    vi.advanceTimersByTime(300);
    reducedMotion = true;
    first();
    expect(changed.mock.lastCall?.[0].phase).toBe('travelling');
    second();
    expect(changed).toHaveBeenLastCalledWith({ phase: 'hidden', label: 'Sistemas' });
    expect(vi.getTimerCount()).toBe(0);
    controller.dispose();
  });

  it('only animates the first loading cycle of a page, then allows the next navigation', () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    const controller = createLoadingController(changed);
    const finish = controller.begin('Perfil', '/profile');
    vi.advanceTimersByTime(300); finish(); vi.runAllTimers();
    changed.mockClear();
    const finishRefresh = controller.begin('Atualizando perfil', '/profile');
    vi.advanceTimersByTime(1000); finishRefresh();
    expect(changed).not.toHaveBeenCalled();
    const finishNextPage = controller.begin('Sistemas', '/dashboard');
    vi.advanceTimersByTime(300);
    expect(changed).toHaveBeenLastCalledWith({ phase: 'travelling', label: 'Sistemas' });
    finishNextPage(); controller.dispose();
  });

  it('keeps sequential authentication and data loads in the same navigation cycle', () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    const controller = createLoadingController(changed);
    const authFinished = controller.begin('Sessão', '/dashboard');
    vi.advanceTimersByTime(100); authFinished();
    const profileFinished = controller.begin('Perfil', '/dashboard');
    vi.advanceTimersByTime(300);
    expect(changed).toHaveBeenLastCalledWith({ phase: 'travelling', label: 'Perfil' });
    profileFinished(); controller.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('allows a later visit to the same pathname with a new navigation key', () => {
    vi.useFakeTimers();
    const changed = vi.fn();
    const controller = createLoadingController(changed);
    const finishFirstVisit = controller.begin('Perfil', Symbol('/profile'));
    vi.advanceTimersByTime(200); finishFirstVisit(); vi.runAllTimers();
    expect(changed).not.toHaveBeenCalled();
    const finishReturnVisit = controller.begin('Perfil', Symbol('/profile'));
    vi.advanceTimersByTime(300);
    expect(changed).toHaveBeenLastCalledWith({ phase: 'travelling', label: 'Perfil' });
    finishReturnVisit(); controller.dispose();
  });
});

describe('Bifrost loading accessibility', () => {
  it.each(['login', 'character'] as const)('keeps the selected %s transition accessible and the runes decorative', (transition) => {
    const html = renderToStaticMarkup(createElement(BifrostLoading, { variant: 'screen', transition, label: 'Carregando personagem' }));
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-atomic="true"');
    expect(html).not.toContain('aria-busy="true"');
    expect(html).toContain('Carregando personagem');
    expect(html).toContain('aria-label="Carregando personagem"');
    expect(html.replace(/<[^>]*>/g, '')).not.toContain('Carregando personagem');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('ᛒᛁᚠᚱᛟᛊᛏ');
    expect(html).not.toContain('Atravessando a Bifrost');
  });

  it.each(['screen', 'panel', 'inline'] as const)('uses simple feedback without a canvas or runes in unmarked %s loading', (variant) => {
    const html = renderToStaticMarkup(createElement(BifrostLoading, { variant, label: 'Salvando…' }));
    expect(html).toContain('role="status"');
    expect(html).toContain('Salvando…');
    expect(html).not.toContain('<canvas');
    expect(html).not.toContain('ᛒᛁᚠᚱᛟᛊᛏ');
    expect(html).not.toContain('bifrost-loading-sr');
  });
});
