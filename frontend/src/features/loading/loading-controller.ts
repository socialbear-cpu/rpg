export type LoadingPhase = 'hidden' | 'travelling' | 'departing';
export interface LoadingState { phase: LoadingPhase; label: string; }

export function createLoadingController(onChange: (state: LoadingState) => void, prefersReducedMotion = () => false) {
  const pending = new Map<symbol, string>();
  let phase: LoadingPhase = 'hidden';
  let label = 'Carregando…';
  let entrance: ReturnType<typeof setTimeout> | undefined;
  let departure: ReturnType<typeof setTimeout> | undefined;
  let settlement: ReturnType<typeof setTimeout> | undefined;
  let navigation: string | symbol | undefined;
  let navigationComplete = false;
  const publish = (next: LoadingPhase) => { phase = next; onChange({ phase, label }); };
  const settleNavigation = () => {
    // Let authentication and page-data effects join the same navigation before it settles.
    if (navigation !== undefined) settlement = setTimeout(() => { navigationComplete = true; settlement = undefined; }, 0);
  };

  return {
    begin(description: string, navigationKey?: string | symbol) {
      if (navigationKey !== undefined && navigationKey !== navigation) {
        navigation = navigationKey; navigationComplete = false;
      }
      if (navigationKey !== undefined && navigationComplete) return () => {};
      clearTimeout(settlement); settlement = undefined;
      const token = Symbol();
      pending.set(token, description);
      label = description;
      clearTimeout(departure);
      if (phase !== 'hidden') publish('travelling');
      else if (!entrance) entrance = setTimeout(() => {
        entrance = undefined;
        if (pending.size) publish('travelling');
      }, 300);
      return () => {
        if (!pending.delete(token)) return;
        if (pending.size) {
          label = [...pending.values()].at(-1)!;
          if (phase !== 'hidden') publish('travelling');
          return;
        }
        clearTimeout(entrance); entrance = undefined;
        if (phase === 'hidden') { settleNavigation(); return; }
        if (prefersReducedMotion()) { publish('hidden'); settleNavigation(); return; }
        publish('departing');
        departure = setTimeout(() => { publish('hidden'); settleNavigation(); }, 160);
      };
    },
    dispose() {
      clearTimeout(entrance); clearTimeout(departure); clearTimeout(settlement);
      entrance = undefined; departure = undefined; settlement = undefined;
      navigation = undefined; navigationComplete = false;
      pending.clear(); phase = 'hidden';
    },
  };
}
