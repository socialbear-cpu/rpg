import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const frontendManifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  scripts: { dev: string; build: string };
};

describe('workspace scripts', () => {
  it('uses Next.js for local development and Turbopack for the production build', () => {
    expect(frontendManifest.scripts.dev).toBe('next dev');
    expect(frontendManifest.scripts.build).toBe('next build --turbopack');
  });
});
