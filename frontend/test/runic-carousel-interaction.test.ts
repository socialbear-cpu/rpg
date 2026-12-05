// @vitest-environment jsdom
import { act, createElement, type AnchorHTMLAttributes } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RunicCarousel } from '../src/features/dashboard/runic-carousel';

vi.mock('next/link', () => ({ default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => createElement('a', props) }));

let host: HTMLDivElement;
let root: Root;
const button = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
const slide = () => host.querySelector('[aria-roledescription="slide"]')!.getAttribute('aria-label');
async function key(target: HTMLElement, value: string, options: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true, ...options });
  await act(async () => { target.dispatchEvent(event); });
  return event;
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  await act(async () => { root.render(createElement(RunicCarousel)); });
});
afterEach(async () => {
  await act(async () => { root.unmount(); }); host.remove(); vi.useRealTimers(); vi.unstubAllGlobals();
});

describe('RunicCarousel interaction', () => {
  it('keeps manual next/previous wraparound', async () => {
    await act(async () => { button('Destaque anterior').click(); });
    expect(slide()).toBe('Destaque 3 de 3');
    await act(async () => { button('Próximo destaque').click(); });
    expect(slide()).toBe('Destaque 1 de 3');
  });

  it('updates pagination, announced content and the destination together', async () => {
    await act(async () => { button('Mostrar destaque 2').click(); });
    expect(slide()).toBe('Destaque 2 de 3');
    expect(button('Mostrar destaque 2').getAttribute('aria-pressed')).toBe('true');
    expect(button('Mostrar destaque 1').getAttribute('aria-pressed')).toBe('false');
    expect(host.querySelector('[aria-live="polite"]')!.textContent).toContain('Comece uma nova história.');
    expect(host.querySelector('a')!.getAttribute('href')).toBe('/dashboard/systems/new');
  });

  it('supports arrows, Home and End on control buttons without moving focus', async () => {
    const control = button('Mostrar destaque 1'); control.focus();
    expect((await key(control, 'ArrowLeft')).defaultPrevented).toBe(true);
    expect(slide()).toBe('Destaque 3 de 3');
    expect((await key(control, 'ArrowRight')).defaultPrevented).toBe(true);
    expect(slide()).toBe('Destaque 1 de 3');
    expect((await key(control, 'End')).defaultPrevented).toBe(true);
    expect(slide()).toBe('Destaque 3 de 3');
    expect((await key(control, 'Home')).defaultPrevented).toBe(true);
    expect(slide()).toBe('Destaque 1 de 3');
    expect(document.activeElement).toBe(control);
  });

  it.each([{ altKey: true }, { ctrlKey: true }, { metaKey: true }])('leaves modified shortcuts untouched: %j', async options => {
    expect((await key(button('Próximo destaque'), 'ArrowRight', options)).defaultPrevented).toBe(false);
    expect(slide()).toBe('Destaque 1 de 3');
  });

  it('does not capture navigation from the slide link or a non-button in the controls', async () => {
    for (const target of [host.querySelector('a')!, host.querySelector<HTMLElement>('.runic-carousel-controls')!]) {
      expect((await key(target, 'ArrowRight')).defaultPrevented).toBe(false);
    }
    expect(slide()).toBe('Destaque 1 de 3');
  });

  it.each(['Tab', 'Enter', ' '])('keeps native %j handling', async value => {
    expect((await key(button('Próximo destaque'), value)).defaultPrevented).toBe(false);
    expect(slide()).toBe('Destaque 1 de 3');
  });

  it('does not advance automatically', async () => {
    await act(async () => { root.unmount(); });
    vi.useFakeTimers();
    root = createRoot(host);
    act(() => { root.render(createElement(RunicCarousel)); });
    expect(vi.getTimerCount()).toBe(0);
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(slide()).toBe('Destaque 1 de 3');
  });
});
