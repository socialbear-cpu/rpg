'use client';

import { useCallback, useState, type FormEvent } from 'react';
import type { SystemAuditResourceType } from '@rpg/contracts/http/system-audit';
import { getSystemAudit, type SystemAuditQuery } from '../../api/system-audit';
import { ManagementState } from './management-state';
import { useAdministrativeResource } from './use-administrative-resource';

const resourceLabels: Record<SystemAuditResourceType, string> = {
  system: 'Sistema', invitation: 'Convite', member: 'Membro', locality: 'Chat', locality_permission: 'Permissão de chat',
  store_item: 'Item de catálogo', store_offer: 'Oferta', store_taxonomy: 'Categoria ou raridade', stock: 'Estoque',
  experience: 'Experiência', progression: 'Progressão', sheet: 'Ficha', event: 'Evento', publication: 'Publicação', poll: 'Votação',
  suggestion: 'Sugestão', admission: 'Admissão', daily_rewards: 'Recompensa diária', administration: 'Administração',
  currency: 'Moeda', storefront: 'Loja', mission: 'Missão', mission_run: 'Execução de missão', system_template: 'Template',
  encounter: 'Encontro', character: 'Personagem', entity_template: 'Modelo de NPC ou criatura',
};

export function SystemAuditLog({ systemId }: { systemId: string }) {
  const [query, setQuery] = useState<SystemAuditQuery>({ page: 1, page_size: 20 });
  const load = useCallback(() => getSystemAudit(systemId, query), [systemId, query]);
  const { data, loading, error, refresh } = useAdministrativeResource(load, systemId);

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const next = Object.fromEntries(new FormData(form));
    if (next.from && next.to && next.from >= next.to) {
      const end = form.to as HTMLInputElement;
      end.setCustomValidity('Escolha uma data posterior ao início.');
      end.reportValidity();
      end.setCustomValidity('');
      return;
    }
    setQuery({ ...next, page: 1, page_size: 20 });
  }

  return <section className="admin-form" aria-label="Auditoria administrativa">
    <h3>Auditoria administrativa</h3>
    <p>Horários em UTC. Textos protegidos mostram só os campos alterados.</p>
    <form className="admin-form" onSubmit={filter} onReset={() => setQuery({ page: 1, page_size: 20 })}>
      <label>Tipo de recurso<select name="resource_type">
        <option value="">Todos</option>
        {Object.entries(resourceLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
      </select></label>
      <label>Ação<input name="action" maxLength={64} pattern="[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*" title="Exemplo: save_access" /></label>
      {Object.entries({ actor_user_id: 'do ator', subject_user_id: 'da pessoa afetada', resource_id: 'do recurso' }).map(([name, label]) =>
        <label key={name}>ID {label}<input name={name} pattern="[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}" title="Informe um UUID" /></label>)}
      <label>De<input type="date" name="from" /></label>
      <label>Até (exclusiva)<input type="date" name="to" /></label>
      <button className="button primary" type="submit">Filtrar auditoria</button>
      <button className="button secondary" type="reset">Limpar filtros</button>
    </form>
    <ManagementState loading={loading} error={error} onRetry={refresh} />
    {data && !loading && !error && <>
      <p>{data.total} registros · página {data.page}</p>
      <ol>{data.entries.map(entry => <li key={entry.id}>
        <p><time dateTime={entry.occurred_at}>{new Date(entry.occurred_at).toLocaleString('pt-BR', { timeZone: 'UTC' })}</time> · {entry.actor_name ?? 'Conta indisponível'} · {entry.action}</p>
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
