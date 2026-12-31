import { expect } from '@playwright/test';
import { zoomTest } from './zoom-fixture';

for (const [width, zoom] of [[360, 1], [1440, 1], [1440, 2], [1280, 4]] as const) {
  for (const path of ['/termos', '/privacidade']) {
    zoomTest('ORG-09 documentos ' + path + ' ' + width + ' zoom ' + zoom, async ({ zoomPage }) => {
      const page = await zoomPage(width, zoom);
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready.then(() => true));
      const contents = page.getByRole('navigation', { name: 'Sumário do documento' });
      const links = contents.getByRole('link');
      const count = await links.count();
      expect(count).toBeGreaterThanOrEqual(7);
      expect(await page.evaluate(() => innerWidth)).toBe(width / zoom);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      const press = (key: string) => page.keyboard.press(key);
      const other = path === '/termos' ? '/privacidade' : '/termos';
      const switchLink = page.getByRole('navigation', { name: 'Documentos institucionais' }).locator('a[href="' + other + '"]');
      for (let i = 0; i < 10 && !await switchLink.evaluate(el => el.matches(':focus')); i++) await press('Tab');
      await expect(switchLink).toBeFocused();
      await press('Enter');
      await expect(page).toHaveURL(other);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(other === '/termos' ? 'Condições de uso' : 'Privacidade');
      await page.goBack();
      await expect(page).toHaveURL(path);
      for (let i = 0; i < 10 && !await links.first().evaluate(el => el.matches(':focus')); i++) await press('Tab');
      for (let i = 0; i < count; i++) {
        const link = links.nth(i);
        await expect(link).toBeFocused();
        await expect(link).toBeInViewport();
        const hash = await link.getAttribute('href');
        const section = page.locator('section' + hash);
        await press('Enter');
        await expect(section).toBeFocused();
        await expect(section.getByRole('heading')).toBeInViewport({ ratio: 0.95 });
        expect(await section.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none')).toBe(true);
        await page.goBack();
        await expect(page).toHaveURL(path);
        await expect(link).toBeFocused();
        await expect(link).toBeInViewport();
        if (i < count - 1) await press('Tab');
      }
      await press('Enter');
      await expect(page.locator('#contato')).toBeFocused();
      await press('Tab');
      await expect(page.locator('a[href^="mailto:"]')).toBeFocused();
      await press('Tab');
      await expect(page.getByRole('link', { name: 'Voltar ao acesso' })).toBeFocused();
      await press('Enter');
      await expect(page).toHaveURL('/');
      console.log('ORG09_LEGAL', path, width, zoom, count);
    });
  }
}
