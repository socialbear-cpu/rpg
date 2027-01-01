'use client';

import { useEffect, useRef, useState } from 'react';
import type { LocalityMapPage, LocalityMapRoom } from '@rpg/contracts/http/locality-navigation';

const fields = [
  ['parent_id', 'Região superior'], ['connections', 'Rotas de saída'], ['entry_mode', 'Deslocamento'],
  ['minimum_level', 'Nível mínimo'], ['secret', 'Chat secreto'], ['position', 'Posição no mapa'],
] as const;
type Field = typeof fields[number][0];
type Decisions = Partial<Record<Field, 'current' | 'draft'>>;

function value(room: LocalityMapRoom, field: Field) {
  if (field === 'position') return [room.map_x, room.map_y];
  if (field === 'connections') return [...room.connections].sort();
  return room[field];
}

function same(a: LocalityMapRoom, b: LocalityMapRoom, field: Field) {
  return JSON.stringify(value(a, field)) === JSON.stringify(value(b, field));
}

export function reviewDestinations(draft: LocalityMapRoom, current: LocalityMapRoom, rooms: LocalityMapRoom[]) {
  const active = new Set(rooms.filter(room => !room.archived).map(room => room.id));
  // Links already saved on the server remain dormant while their targets are archived.
  const unavailable = new Set<string>();
  const connections = draft.connections.filter(id => {
    if (active.has(id) || current.connections.includes(id)) return true;
    unavailable.add(id);
    return false;
  });
  let parent_id = draft.parent_id;
  if (parent_id && !active.has(parent_id) && parent_id !== current.parent_id) {
    unavailable.add(parent_id);
    parent_id = current.parent_id;
  }
  return { cleaned: { ...draft, parent_id, connections }, unavailable: [...unavailable] };
}

export function reconcileNavigation(base: LocalityMapRoom, draft: LocalityMapRoom, current: LocalityMapRoom, decisions: Decisions) {
  const merged = { ...current };
  const conflicts: typeof fields[number][] = [];
  for (const pair of fields) {
    const [field] = pair;
    if (same(base, draft, field) || same(current, draft, field)) continue;
    if (!same(base, current, field)) {
      conflicts.push(pair);
      if (decisions[field] !== 'draft') continue;
    }
    // Coordinates form a single position. Never combine axes from different edits.
    if (field === 'position') {
      merged.map_x = draft.map_x;
      merged.map_y = draft.map_y;
    } else Object.assign(merged, { [field]: draft[field] });
  }
  return { merged, conflicts, dirty: fields.some(([field]) => !same(merged, current, field)) };
}

export function NavigationConflict({ readMap, base, draft, reason, originalRooms, apply }: {
  readMap: () => Promise<LocalityMapPage>; base: LocalityMapRoom; draft: LocalityMapRoom; originalRooms: LocalityMapRoom[];
  reason: 'archived' | 'conflict' | 'destination';
  apply: (map: LocalityMapPage, draft: LocalityMapRoom | null) => void;
}) {
  const [removed, setRemoved] = useState<LocalityMapPage | null>(null);
  const [latest, setLatest] = useState<LocalityMapPage | null>(null);
  const [decisions, setDecisions] = useState<Decisions>({});
  const [loading, setLoading] = useState(false);
  const [waitingForRestore, setWaitingForRestore] = useState(reason === 'archived');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error || latest || removed) feedback.current?.focus();
  }, [error, latest, removed]);
  async function compare() {
    if (pending.current) return;
    pending.current = true;
    setLoading(true);
    setError('');
    try {
      const map = await readMap();
      const room = map.rooms.find(item => item.id === base.id);
      if (!room) { setRemoved(map); return; }
      if (room.archived) {
        setWaitingForRestore(true);
        throw new Error('O chat continua arquivado. O rascunho foi mantido.');
      }
      if (room.revision < base.revision || (reason === 'conflict' && room.revision === base.revision)) {
        throw new Error('A nova versão ainda não está disponível. Tente novamente.');
      }
      setLatest(map);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível consultar o mapa.');
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }
  if (removed) return <div>
    <p role="alert" tabIndex={-1} ref={feedback}>{base.name} não está mais no mapa. O rascunho não pode ser salvo em outro chat.</p>
    <button type="button" onClick={() => apply(removed, null)}>Descartar rascunho e atualizar mapa</button>
  </div>;
  if (!latest) return <div aria-busy={loading}>
    <p>{waitingForRestore ? 'Após reativar o chat, consulte o mapa para revisar o rascunho.' : 'Seu rascunho foi mantido. Compare as versões antes de salvar.'}</p>
    {error && <p role="alert" tabIndex={-1} ref={feedback}>{error}</p>}
    <button type="button" disabled={loading} onClick={compare}>{waitingForRestore ? 'Verificar reativação' : reason === 'destination' ? 'Revisar destinos' : 'Comparar versões'}</button>
  </div>;

  const current = latest.rooms.find(item => item.id === base.id)!;
  const { cleaned, unavailable } = reviewDestinations(draft, current, latest.rooms);
  const { merged, conflicts, dirty } = reconcileNavigation(base, cleaned, current, decisions);
  const name = (id: string) => latest.rooms.find(item => item.id === id)?.name
    ?? originalRooms.find(item => item.id === id)?.name ?? 'Chat indisponível';
  function describe(room: LocalityMapRoom, field: Field) {
    if (field === 'position') return room.map_x == null ? 'Sem posição' : room.map_x + ', ' + room.map_y;
    if (field === 'connections') return room.connections.map(name).join(', ') || 'Nenhuma';
    if (field === 'parent_id') return room.parent_id ? name(room.parent_id) : 'Sem região';
    if (field === 'secret') return room.secret ? 'Sim' : 'Não';
    if (field === 'entry_mode') return room.entry_mode === 'free' ? 'Livre' : 'Por rota';
    return room.minimum_level ?? 'Sem mínimo';
  }
  return <section aria-label="Comparar versões">
    <p ref={feedback} tabIndex={-1}>Alterações em campos diferentes serão combinadas. Revise o resultado antes de salvar.</p>
    {unavailable.length > 0 && <label>
      <input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
      Retirar do rascunho os destinos arquivados ou removidos ({unavailable.map(name).join(', ')})
    </label>}
    {conflicts.map(([field, label]) => <fieldset key={field}>
      <legend>{label}</legend>
      <label><input type="radio" name={field} onChange={() => setDecisions({ ...decisions, [field]: 'current' })} />
        Versão atual ({describe(current, field)})</label>
      <label><input type="radio" name={field} onChange={() => setDecisions({ ...decisions, [field]: 'draft' })} />
        Meu rascunho ({describe(cleaned, field)})</label>
    </fieldset>)}
    <button type="button" disabled={(unavailable.length > 0 && !confirmed) || conflicts.some(([field]) => !decisions[field])}
      onClick={() => apply(latest, dirty ? merged : null)}>Aplicar ao rascunho</button>
  </section>;
}
