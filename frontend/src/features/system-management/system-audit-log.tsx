'use client';

import { useCallback, useState, type FormEvent } from 'react';
import type { SystemAuditResourceType } from '@rpg/contracts/http/system-audit';
import { getSystemAudit, type SystemAuditQuery } from '../../api/system-audit';
import { ManagementState } from './management-state';
import { useAdministrativeResource } from './use-administrative-resource';

const resourceLabels: Record<SystemAuditResourceType, string> = {
  system: 'Sistema', invitation: 'Convite', member: 'Membro', locality: 'Localidade', locality_permission: 'Permissão de localidade',
  store_item: 'Item de catálogo', store_offer: 'Oferta', store_taxonomy: 'Categoria ou raridade', stock: 'Estoque',
  experience: 'Experiência', progression: 'Progressão', sheet: 'Ficha', event: 'Evento', publication: 'Publicação', poll: 'Votação',
  suggestion: 'Sugestão', admission: 'Admissão', daily_rewards: 'Recompensa diária', administration: 'Administração',
  currency: 'Moeda', storefront: 'Loja', mission: 'Missão', mission_run: 'Execução de missão', system_template: 'Template',
  encounter: 'Encontro', character: 'Personagem', entity_template: 'Modelo de NPC ou criatura',
};

export function SystemAuditLog({ systemId }: { systemId: string }) {
  const [query, setQuery] = useState<SystemAuditQuery>({ page: 1, page_size: 20 });
  const load = useCallback(() => getSystemAudit(systemId, query), [systemId, query]);
  const { data, loading, error, refresh } = useAdministrativeResource(load, systemId + JSON.stringify(query));

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next: SystemAuditQuery = { page: 1, page_size: 20 };
    for (const key of ['action', 'actor_user_id', 'subject_user_id', 'resource_id', 'from', 'to'] as const) {
      const value = String(form.get(key) ?? '').trim();
      if (value) next[key] = value;
    }
    const type = String(form.get('resource_type') ?? '');
    if (Object.hasOwn(resourceLabels, type)) next.resource_type = type as SystemAuditResourceType;
    setQuery(next);
  }

  return <section className="admin-form" aria-label="Auditoria administrativa">
    <h3>Auditoria administrativa</h3>
    <p>Alterações estruturais. Textos protegidos mostram apenas os campos alterados. O período usa UTC e a data final é exclusiva.</p>
    <form className="admin-form" onSubmit={filter}>
      <label>Tipo de recurso<select name="resource_type">
        <option value="">Todos</option>
        {Object.entries(resourceLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
      </select></label>
      <label>Ação<input name="action" maxLength={64} /></label>
      <label>ID do ator<input name="actor_user_id" /></label>
      <label>ID da pessoa afetada<input name="subject_user_id" /></label>
      <label>ID do recurso<input name="resource_id" /></label>
      <label>De<input type="date" name="from" /></label>
      <label>Até (exclusiva)<input type="date" name="to" /></label>
      <button className="button primary" type="submit">Filtrar auditoria</button>
    </form>
    <ManagementState loading={loading} error={error} onRetry={refresh} />
    {data && !loading && !error && <>
      <p>{data.total} registros · página {data.page}</p>
      <ol>{data.entries.map(entry => <li key={entry.id}>
        <p><time dateTime={entry.occurred_at}>{new Date(entry.occurred_at).toLocaleString('pt-BR')}</time> · {entry.actor_name ?? 'Conta indisponível'} · {entry.action}</p>
        <p>{resourceLabels[entry.resource_type as SystemAuditResourceType] ?? entry.resource_type} {entry.resource_id}</p>
        {entry.subject_user_id && <p>Pessoa afetada · {entry.subject_user_id}</p>}
        {entry.format_version === 0 ? <p>Registro antigo sem diferenças disponíveis</p> : entry.changes ? <details>
          <summary>Campos alterados · {entry.changes.fields_changed.join(', ')}</summary>
          <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{JSON.stringify({ antes: entry.changes.before, depois: entry.changes.after }, null, 2)}</pre>
        </details> : <p>Sem diferenças disponíveis</p>}
      </li>)}</ol>
      {data.total === 0 && <p>Nenhum registro encontrado.</p>}
      <div className="admin-actions">
        <button className="button secondary" type="button" disabled={data.page <= 1} onClick={() => setQuery({ ...query, page: data.page - 1 })}>Anterior</button>
        <button className="button secondary" type="button" disabled={data.page * data.page_size >= data.total}
          onClick={() => setQuery({ ...query, page: data.page + 1 })}>Próxima</button>
      </div>
    </>}
  </section>;
}
