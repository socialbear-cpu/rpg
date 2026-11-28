import { afterEach, expect, it, vi } from 'vitest';
import { scrollToStoreOffers } from '../src/features/store/store-card.js';

afterEach(() => vi.unstubAllGlobals());

it.each([false, true])('keeps Explore scrolling appropriate for reduced motion: %s', (reduced) => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: reduced }) });
  const scrollIntoView = vi.fn();
  scrollToStoreOffers({ scrollIntoView });
  expect(scrollIntoView).toHaveBeenCalledWith({ behavior: reduced ? 'instant' : 'smooth', block: 'nearest' });
});
