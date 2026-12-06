import { afterEach, describe, expect, it, vi } from 'vitest';
import { subscribeRoomReconnect } from '../src/features/chats/room-reconnect';

afterEach(() => vi.unstubAllGlobals());
describe('room read reconnection', () => {
  it('refreshes immediately on network return and visible tab, coalescing through the existing loader', () => {
    const win = new EventTarget(), doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
    vi.stubGlobal('window', win); vi.stubGlobal('document', doc);
    const reconnect = vi.fn(), offline = vi.fn();
    const stop = subscribeRoomReconnect(reconnect, offline);
    win.dispatchEvent(new Event('online'));
    expect(reconnect).toHaveBeenCalledTimes(1);
    win.dispatchEvent(new Event('offline'));
    expect(offline).toHaveBeenCalledTimes(1);
    doc.visibilityState = 'hidden'; doc.dispatchEvent(new Event('visibilitychange')); win.dispatchEvent(new Event('online'));
    expect(reconnect).toHaveBeenCalledTimes(1);
    doc.visibilityState = 'visible'; doc.dispatchEvent(new Event('visibilitychange'));
    expect(reconnect).toHaveBeenCalledTimes(2);
    stop(); win.dispatchEvent(new Event('online')); win.dispatchEvent(new Event('offline')); doc.dispatchEvent(new Event('visibilitychange'));
    expect(reconnect).toHaveBeenCalledTimes(2); expect(offline).toHaveBeenCalledTimes(1);
  });
});
