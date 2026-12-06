export type RoomConnection = 'connecting' | 'connected' | 'reconnecting' | 'offline';

// Only read loaders belong here. Mutations must always require a new user action.
export function subscribeRoomReconnect(reconnect: () => void, offline: () => void) {
  const resume = () => { if (document.visibilityState !== 'hidden') reconnect(); };
  window.addEventListener('online', resume);
  window.addEventListener('offline', offline);
  document.addEventListener('visibilitychange', resume);
  return () => {
    window.removeEventListener('online', resume);
    window.removeEventListener('offline', offline);
    document.removeEventListener('visibilitychange', resume);
  };
}
