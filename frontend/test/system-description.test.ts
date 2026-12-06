// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SystemDescription } from '../src/features/characters/system-description';
beforeEach(() => vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true));
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('shared lobby description', () => {
  it('shows a line-based expansion control only when the paragraph overflows', () => {
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(180);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(80);
    const description = 'História do sistema. '.repeat(30), host = document.createElement('div'), root = createRoot(host);
    act(() => root.render(createElement(SystemDescription, { description, maxLines: 4 })));
    const button = host.querySelector('button')!;
    expect(button?.textContent).toBe('Mostrar mais');
    expect(button.getAttribute('aria-controls')).toBe(host.querySelector('p')!.id);
    act(() => button.click());
    expect(button.textContent).toBe('Mostrar menos');
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(host.querySelector('p')!.textContent).toBe(description.trim());
    act(() => button.click());
    expect(button.getAttribute('aria-expanded')).toBe('false');
    act(() => root.unmount());
  });
  it('updates overflow after resizing and omits the control when all lines fit', () => {
    let height = 80;
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(() => height);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(80);
    const host = document.createElement('div'), root = createRoot(host);
    act(() => root.render(createElement(SystemDescription, { description: 'Texto longo. '.repeat(40), maxLines: 4 })));
    expect(host.querySelector('button')).toBeNull();
    height = 180;
    act(() => window.dispatchEvent(new Event('resize')));
    expect(host.querySelector('button')?.textContent).toBe('Mostrar mais');
    height = 80;
    act(() => window.dispatchEvent(new Event('resize')));
    expect(host.querySelector('button')).toBeNull();
    act(() => root.unmount());
  });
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
