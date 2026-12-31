import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError, cancelTradeOffer, getMyProfile, postProfileComment,
  respondToSocialInvitation, respondToTradeOffer, saveOwnerExperienceSettings, updateGameSystemLifecycle, updateMyProfile,
  checkHealth, getGameSystems, getTradeOffers, getVoiceTable, purchaseStoreOffer,
  deleteGameSystemCover, getGameSystemCoverUrl, uploadGameSystemCover,
} from '../src/api.js';
import { config } from '../src/config';

const auth = vi.hoisted(() => ({ token: 'test-token' as string | null }));
vi.mock('../src/supabase-auth', () => ({ getValidAccessToken: async () => auth.token }));

afterEach(() => { auth.token = 'test-token'; vi.unstubAllGlobals(); });

describe('authenticated API requests', () => {
  it('preserves domain query strings, nested paths and purchase payloads', async () => {
    const fetch = vi.fn().mockImplementation(async () => Response.json({ status: 'ok' }));
    vi.stubGlobal('fetch', fetch);
    await getGameSystems({ includeArchived: true });
    expect(fetch.mock.lastCall![0]).toBe('/api/v1/game-systems?include_archived=true');
    await getTradeOffers('history', 12, 24);
    expect(fetch.mock.lastCall![0]).toBe('/api/v1/me/trade-offers?box=history&limit=12&offset=24');
    await getVoiceTable('system/a', 'character b', 'table/c');
    expect(fetch.mock.lastCall![0]).toBe('/api/v1/game-systems/system%2Fa/characters/character%20b/voice-lobby/tables/table%2Fc');
    await purchaseStoreOffer('system/a', 'character', 'offer');
    const [path, init] = fetch.mock.lastCall! as [string, RequestInit];
    expect(path).toBe('/api/v1/game-systems/system%2Fa/store/purchases');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ character_id: 'character', store_product_id: 'offer', quantity: 1 });
  });

  it('keeps health public and uncached even without a session', async () => {
    auth.token = null;
    const fetch = vi.fn().mockResolvedValue(Response.json({ status: 'ok' }));
    vi.stubGlobal('fetch', fetch);
    await expect(checkHealth()).resolves.toEqual({ status: 'ok' });
    expect(fetch).toHaveBeenCalledWith('/healthz', { cache: 'no-store' });
  });

  it('keeps cover URLs, binary uploads and authenticated deletion intact', async () => {
    const fetch = vi.fn().mockImplementation(async () => Response.json({}));
    vi.stubGlobal('fetch', fetch);
    const file = new File(['image'], 'cover.png', { type: 'image/png' });
    const path = await uploadGameSystemCover('11111111-1111-1111-1111-111111111111', file);
    expect(path).toMatch(/^11111111-1111-1111-1111-111111111111\/[0-9a-f-]{36}\.png$/);
    const [url, init] = fetch.mock.lastCall! as [string, RequestInit];
    expect(url).toBe(`${config.supabaseUrl.replace(/\/$/, '')}/storage/v1/object/game-system-covers/${path}`);
    expect(init.method).toBe('POST');
    expect(init.body).toBe(file);
    expect(new Headers(init.headers).get('Content-Type')).toBe('image/png');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer test-token');
    expect(new Headers(init.headers).get('apikey')).toBe(config.supabasePublishableKey);
    expect(new Headers(init.headers).get('x-upsert')).toBe('false');
    fetch.mockResolvedValueOnce(Response.json([{ name: path }]));
    await deleteGameSystemCover(path);
    expect(fetch.mock.lastCall![1].method).toBe('DELETE');
    expect(JSON.parse(fetch.mock.lastCall![1].body)).toEqual({ prefixes: [path] });
    fetch.mockResolvedValueOnce(Response.json([]));
    await expect(deleteGameSystemCover(path)).rejects.toThrow('Remoção da capa não confirmada');
    expect(getGameSystemCoverUrl(null)).toBeNull();
    expect(getGameSystemCoverUrl('a/cover b.png')).toBe(`${config.supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/game-system-covers/a/cover%20b.png`);
  });

  it('rejects invalid cover input before sending it and preserves Storage errors', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ message: 'Upload negado' }, { status: 403 }));
    vi.stubGlobal('fetch', fetch);
    await expect(uploadGameSystemCover('system', new File(['x'], 'file.txt', { type: 'text/plain' }))).rejects.toThrow('Use uma imagem JPEG, PNG, WebP ou AVIF.');
    await expect(uploadGameSystemCover('system', new File([], 'cover.png', { type: 'image/png' }))).rejects.toThrow('A imagem deve ter no máximo 5 MB.');
    await expect(deleteGameSystemCover('../other')).rejects.toThrow('Caminho de imagem inválido.');
    expect(fetch).not.toHaveBeenCalled();
    await expect(uploadGameSystemCover('system', new File(['x'], 'cover.png', { type: 'image/png' }))).rejects.toThrow('Upload negado');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('keeps JSON methods, payloads, encoded paths and authentication', async () => {
    const fetch = vi.fn().mockImplementation(async () => Response.json({ status: 'ok' }));
    vi.stubGlobal('fetch', fetch);
    const cases = [
      { run: () => postProfileComment('nome/espaço', 'Olá'), path: '/api/v1/social/profiles/nome%2Fespa%C3%A7o/comments', method: 'POST', body: { content: 'Olá' } },
      { run: () => updateMyProfile({ bio: null, interests: [] }), path: '/api/v1/me/profile', method: 'PATCH', body: { bio: null, interests: [] } },
      { run: () => saveOwnerExperienceSettings('system', { xp_per_level: 100, sources: [] }), path: '/api/v1/owner/game-systems/system/xp', method: 'PUT', body: { xp_per_level: 100, sources: [] } },
      { run: () => updateGameSystemLifecycle('system', 'archive'), path: '/api/v1/game-systems/system/lifecycle', method: 'PATCH', body: { action: 'archive' } },
      { run: () => respondToSocialInvitation('invite', 'accept'), path: '/api/v1/social-invitations/invite/respond', method: 'POST', body: { decision: 'accept' } },
      { run: () => respondToSocialInvitation('invite', 'accept', 'character'), path: '/api/v1/social-invitations/invite/respond', method: 'POST', body: { decision: 'accept', character_id: 'character' } },
      { run: () => cancelTradeOffer('offer'), path: '/api/v1/me/trade-offers/offer/cancel', method: 'POST', body: {} },
    ];
    for (const entry of cases) {
      await entry.run();
      const [path, init] = fetch.mock.lastCall! as [string, RequestInit];
      expect(path).toBe(entry.path);
      expect(init.method).toBe(entry.method);
      expect(init.cache).toBe('no-store');
      expect(new Headers(init.headers).get('Authorization')).toBe('Bearer test-token');
      expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
      expect(JSON.parse(init.body as string)).toEqual(entry.body);
    }
  });

  it('does not send requests without a session', async () => {
    auth.token = null;
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    await expect(getMyProfile()).rejects.toThrow('Entre na sua conta antes de continuar.');
    await expect(getMyProfile()).rejects.toBeInstanceOf(ApiError);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('does not replay trade acceptance after an inventory conflict', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ error: 'Um item mudou; a oferta foi encerrada.' }, { status: 409 }));
    vi.stubGlobal('fetch', fetch);
    await expect(respondToTradeOffer('offer', 'accept')).rejects.toThrow('Um item mudou; a oferta foi encerrada.');
    expect(fetch).toHaveBeenCalledTimes(1);
    const [, init] = fetch.mock.lastCall! as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({ action: 'accept' });
  });

  it('returns profile data and preserves server errors and HTTP fallback messages', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ display_name: 'Jogador' }))
      .mockResolvedValueOnce(Response.json({ error: 'Acesso negado' }, { status: 403 }))
      .mockResolvedValueOnce(new Response('unavailable', { status: 503 }));
    vi.stubGlobal('fetch', fetch);
    await expect(getMyProfile()).resolves.toEqual({ display_name: 'Jogador' });
    await expect(updateMyProfile({ display_name: 'Nome' })).rejects.toThrow('Acesso negado');
    await expect(getMyProfile()).rejects.toThrow('API respondeu 503');
  });
});
