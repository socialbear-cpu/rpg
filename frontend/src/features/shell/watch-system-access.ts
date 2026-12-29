// Both management surfaces must recheck a restored tab, including browser back/forward cache.
export function watchSystemAccess(refresh: () => void) {
  const check = () => {
    if (document.visibilityState !== 'hidden') refresh();
  };
  const restore = (event: PageTransitionEvent) => { if (event.persisted) check(); };
  window.addEventListener('focus', check);
  window.addEventListener('pageshow', restore);
  document.addEventListener('visibilitychange', check);
  return () => {
    window.removeEventListener('focus', check);
    window.removeEventListener('pageshow', restore);
    document.removeEventListener('visibilitychange', check);
  };
}
