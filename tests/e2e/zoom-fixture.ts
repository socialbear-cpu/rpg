import { mkdirSync, writeFileSync } from 'node:fs';
import { test, type BrowserContext, type Page } from '@playwright/test';

type ZoomPage = (width: number, zoom: number) => Promise<Page>;

// A disposable profile keeps Chromium's per-origin zoom out of the user's browser.
export const zoomTest = test.extend<{ zoomPage: ZoomPage }>({
  zoomPage: async ({ page, playwright, baseURL }, use, info) => {
    let context: BrowserContext | undefined;
    try {
      await use(async (width, zoom) => {
        if (zoom === 1 || process.env.ORG09_NATIVE_ZOOM !== '1') {
          await page.setViewportSize({ width: width / zoom, height: 900 / zoom });
          return page;
        }
        const extension = info.outputPath('local-zoom');
        mkdirSync(extension, { recursive: true });
        writeFileSync(info.outputPath('local-zoom', 'manifest.json'), JSON.stringify({
          manifest_version: 3, name: 'Local zoom check', version: '1.0', background: { service_worker: 'zoom.js' },
        }));
        writeFileSync(info.outputPath('local-zoom', 'zoom.js'), 'chrome.runtime.onInstalled.addListener(() => {});');
        context = await playwright.chromium.launchPersistentContext('', {
          channel: 'chromium', headless: true, baseURL, viewport: { width, height: 900 },
          args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
        });
        const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
        const local = context.pages()[0]!;
        await local.goto('/');
        await worker.evaluate(async scale => {
          const tabs = (globalThis as any).chrome.tabs;
          const [active] = await tabs.query({ active: true, currentWindow: true });
          await tabs.setZoom(active.id, scale);
        }, zoom);
        await local.waitForFunction(scale => Math.abs(devicePixelRatio - scale) < 0.01, zoom);
        return local;
      });
    } finally {
      await context?.close();
    }
  },
});

export async function captureLayout(page: Page, label: string, fullPage = false) {
  if (!process.env.ORG09_CAPTURE) return;
  const dir = '.test-tools/' + process.env.ORG09_CAPTURE;
  const path = dir + '/' + label + '.png';
  if (process.env.ORG09_NATIVE_ZOOM !== '1' || await page.evaluate(() => devicePixelRatio === 1)) {
    await page.screenshot({ path, animations: 'disabled', fullPage });
    return;
  }
  const data = await viewportPng(page);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path, Buffer.from(data, 'base64'));
}

export async function viewportPng(page: Page) {
  // Chromium's native viewport avoids applying the zoom twice to the screenshot clip.
  const session = await page.context().newCDPSession(page);
  try {
    const { data } = await session.send('Page.captureScreenshot', { captureBeyondViewport: false });
    return data;
  } finally {
    await session.detach();
  }
}
