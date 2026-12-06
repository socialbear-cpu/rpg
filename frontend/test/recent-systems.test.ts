// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { orderSystemsByRecency, readRecentSystemIds, recordRecentSystem } from '../src/features/dashboard/recent-systems';

const key = (user: string) => `bifrost:recent-systems:v1:${user}`;
beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('local system recency', () => {
  it('records opening order, moves a repeated ID to the front and stores IDs only', () => {
    recordRecentSystem('a', 'first'); recordRecentSystem('a', 'second'); recordRecentSystem('a', 'first');
    expect(readRecentSystemIds('a')).toEqual(['first', 'second']);
    expect(JSON.parse(localStorage.getItem(key('a'))!)).toEqual({ version: 1, ids: ['first', 'second'] });
  });

  it('keeps at most twenty distinct IDs', () => {
    for (let i = 0; i < 25; i++) recordRecentSystem('a', `system-${i}`);
    expect(readRecentSystemIds('a')).toEqual(Array.from({ length: 20 }, (_, i) => `system-${24 - i}`));
  });

  it('isolates accounts and skips storage when identity is absent', () => {
    recordRecentSystem('a', 'first'); recordRecentSystem('b', 'second');
    expect(readRecentSystemIds('a')).toEqual(['first']); expect(readRecentSystemIds('b')).toEqual(['second']);
    expect(recordRecentSystem(undefined, 'third')).toEqual([]); expect(readRecentSystemIds(undefined)).toEqual([]);
    expect(localStorage.length).toBe(2);
  });

  it.each(['invalid json', 'null', '[]', '{"version":2,"ids":["first"]}', '{"version":1,"ids":{}}'])('ignores invalid saved data: %s', raw => {
    localStorage.setItem(key('a'), raw); expect(readRecentSystemIds('a')).toEqual([]);
  });

  it('filters invalid and duplicate IDs and limits untrusted saved lists', () => {
    localStorage.setItem(key('a'), JSON.stringify({ version: 1, ids: ['first', null, '', ' ', 2, 'first', 'x'.repeat(129), ...Array.from({ length: 25 }, (_, i) => `id-${i}`)] }));
    const ids = readRecentSystemIds('a'); expect(ids.length).toBe(20); expect(ids.slice(0, 2)).toEqual(['first', 'id-0']);
  });

  it('discards oversized storage values', () => {
    localStorage.setItem(key('a'), ' '.repeat(9000)); expect(readRecentSystemIds('a')).toEqual([]);
  });

  it('does not throw on blocked reads or writes and retains an in-memory fallback', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    expect(readRecentSystemIds('a')).toEqual([]);
    expect(recordRecentSystem('a', 'second', ['first'])).toEqual(['second', 'first']);
  });

  it('includes more recent storage contents when recording from a stale tab', () => {
    recordRecentSystem('a', 'first'); recordRecentSystem('a', 'second');
    expect(recordRecentSystem('a', 'third', ['first'])).toEqual(['third', 'second', 'first']);
  });

  it('keeps opening order in memory when reads succeed but writes fail', () => {
    recordRecentSystem('a', 'first'); recordRecentSystem('a', 'second');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    const afterFirst = recordRecentSystem('a', 'first', ['second', 'first']);
    const afterThird = recordRecentSystem('a', 'third', afterFirst);
    expect(afterThird).toEqual(['third', 'first', 'second']);
  });

  it('continues with memory when accessing localStorage itself is forbidden', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('SecurityError'); });
    expect(readRecentSystemIds('a')).toEqual([]);
    expect(recordRecentSystem('a', 'second', ['first'])).toEqual(['second', 'first']);
  });

  it('does not require window during server rendering', () => {
    vi.stubGlobal('window', undefined);
    expect(readRecentSystemIds('a')).toEqual([]);
    expect(recordRecentSystem('a', 'second', ['first'])).toEqual(['second', 'first']);
  });

  it('prioritizes visible active systems without mutation or resurrecting missing IDs', () => {
    const systems = [{ id: 'first' }, { id: 'second' }, { id: 'third' }, { id: 'paused', is_active: false }];
    const snapshot = structuredClone(systems);
    expect(orderSystemsByRecency(systems, ['missing', 'paused', 'second']).map(s => s.id)).toEqual(['second', 'first', 'third', 'paused']);
    expect(systems).toEqual(snapshot); expect(orderSystemsByRecency(systems, [])).not.toBe(systems);
    expect(orderSystemsByRecency(systems, []).map(s => s.id)).toEqual(systems.map(s => s.id));
  });
});
