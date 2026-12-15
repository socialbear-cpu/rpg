export const managementHistoryIndex = 'bifrostManagementIndex';

let guard: { pop: (event: PopStateEvent) => void; pushed: () => void } | undefined;
let installed = false;

/** Install before the router so it cannot unmount an editor before confirmation. */
export function installManagementHistoryGuard() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const push = history.pushState.bind(history);
  const replace = history.replaceState.bind(history);
  const index = () => Number(history.state?.[managementHistoryIndex] ?? 0);
  history.pushState = (state, unused, url) => {
    push({ ...state, [managementHistoryIndex]: index() + 1 }, unused, url);
    guard?.pushed();
  };
  history.replaceState = (state, unused, url) => replace({ ...state, [managementHistoryIndex]: state?.[managementHistoryIndex] ?? index() }, unused, url);
  history.replaceState(history.state, '', location.href);
  window.addEventListener('popstate', event => guard?.pop(event), true);
}

export function registerManagementHistoryGuard(handler: NonNullable<typeof guard>) {
  guard = handler;
  return () => { if (guard === handler) guard = undefined; };
}
