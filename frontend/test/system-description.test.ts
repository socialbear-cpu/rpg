// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SystemDescription } from '../src/features/characters/system-description';
beforeEach(() => vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true));
afterEach(() => vi.unstubAllGlobals());

describe('shared lobby description', () => {
  it('keeps short descriptions complete without an extra control', () => {
    const host = document.createElement('div'), root = createRoot(host);
    act(() => root.render(createElement(SystemDescription, { description: 'Uma campanha.' })));
    expect(host.textContent).toBe('Uma campanha.'); expect(host.querySelector('button')).toBeNull(); act(() => root.unmount());
  });
  it('expands and collapses a long description with a named relationship', () => {
    const description = 'Uma história muito extensa. '.repeat(40), host = document.createElement('div'), root = createRoot(host);
    act(() => root.render(createElement(SystemDescription, { description })));
    const button = host.querySelector('button')!; expect(host.querySelector('p')!.textContent!.length).toBeLessThan(description.length);
    expect(button.getAttribute('aria-expanded')).toBe('false'); expect(button.getAttribute('aria-controls')).toBe(host.querySelector('p')!.id);
    act(() => button.click()); expect(host.querySelector('p')!.textContent).toBe(description.trim()); expect(button.getAttribute('aria-expanded')).toBe('true');
    act(() => button.click()); expect(button.getAttribute('aria-expanded')).toBe('false'); act(() => root.unmount());
  });
});
