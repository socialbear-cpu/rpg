'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { getGameSystemCoverUrl, type GameSystem, type SystemRole } from '../../api';
import { filterDashboardSystems, type SystemFilters } from './system-filters';
import { BifrostLoading } from '../loading/bifrost-loading';
import { UiIcon } from '../shell/ui-icon';

interface SystemsSectionProps {
  systems: GameSystem[];
  loading: boolean;
  error: string | null;
  onCreate: () => void;
  onEnter: (systemId: string) => void;
  ownerSystemIds?: Set<string>;
  systemRoles?: ReadonlyMap<string, SystemRole>;
  isPlatformAdmin?: boolean;
  onManage?: (systemId: string) => void;
  rolesStatus?: 'loading' | 'ready' | 'error';
  onRetryRoles?: () => void;
}

const roleLabels: Record<SystemRole, string> = { owner: 'Mestre', mod: 'Moderador', user: 'Jogador' };

export function SystemsSection({ systems, loading, error, onCreate, onEnter, ownerSystemIds = new Set(), systemRoles, isPlatformAdmin = false, onManage, rolesStatus = 'ready', onRetryRoles }: SystemsSectionProps) {
  const id = useId();
  const filterDisclosure = useRef<HTMLDetailsElement>(null);
  const [query, setQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState<SystemFilters['role']>('all');
  const [selectedMode, setSelectedMode] = useState<SystemFilters['mode']>('all');
  const showModeFilter = new Set(systems.filter(system => system.play_mode?.length).map(system => [...new Set(system.play_mode)].sort().join(','))).size > 1;
  const role = rolesStatus === 'ready' ? selectedRole : 'all';
  const mode = showModeFilter ? selectedMode : 'all';
  const filteredSystems = filterDashboardSystems(systems, { query, role, mode }, systemRoles);
  useEffect(() => { if (rolesStatus !== 'ready') setSelectedRole('all'); }, [rolesStatus]);
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      const details = filterDisclosure.current;
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) details.open = false;
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, []);

  function clearFilters() { setQuery(''); setSelectedRole('all'); setSelectedMode('all'); }

  return (
    <section className="worlds-section" aria-labelledby="systems-title">
      <div className="worlds-section-heading">
        <div>
          <h1 id="systems-title">Explorar sistemas</h1>
          <p>Descubra mundos e escolha sua próxima aventura.</p>
        </div>
        {(systems.length > 0 || loading || error) && (
          <button type="button" className="worlds-create" onClick={onCreate}><span aria-hidden="true">+</span> Criar sistema</button>
        )}
      </div>
      {!loading && !error && systems.length > 0 && <div className="worlds-search-area" role="search" aria-label="Localizar sistemas">
        <div className="worlds-search-bar">
          <label className="worlds-search-label" htmlFor={`${id}-search`}>Buscar sistemas</label>
          <input id={`${id}-search`} type="search" value={query} placeholder="Pesquisar sistemas…" onChange={event => setQuery(event.target.value)} />
          <details className="worlds-filter-disclosure" ref={filterDisclosure} onKeyDown={event => {
            if (event.key === 'Escape' && event.currentTarget.open) {
              event.preventDefault(); event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus();
            }
          }}>
            <summary aria-label="Filtrar sistemas" title="Filtrar sistemas"><UiIcon name="filter" />{(role !== 'all' || mode !== 'all') && <span className="worlds-filter-active" aria-hidden="true" />}</summary>
            <div className="worlds-filter-panel">
        <div><label htmlFor={`${id}-role`}>Papel no sistema</label><select id={`${id}-role`} aria-label="Papel no sistema" value={role} disabled={rolesStatus !== 'ready'} onChange={event => setSelectedRole(event.target.value as SystemFilters['role'])}>
          <option value="all">Todos os papéis</option><option value="owner">Mestre</option><option value="mod">Moderador</option><option value="user">Jogador</option>
        </select></div>
        {showModeFilter && <div><label htmlFor={`${id}-mode`}>Modalidade</label><select id={`${id}-mode`} aria-label="Modalidade" value={mode} onChange={event => setSelectedMode(event.target.value as SystemFilters['mode'])}>
          <option value="all">Todas</option><option value="text">Texto</option><option value="voice">Voz</option>
        </select></div>}
            </div>
          </details>
        </div>
        {(query || role !== 'all' || mode !== 'all') && <button type="button" className="worlds-clear-filters" onClick={clearFilters}>Limpar filtros</button>}
      </div>}
      {loading && (
        <BifrostLoading variant="panel" skeleton="systems" label="Preparando seus mundos..." />
      )}
      {error && <p className="worlds-error" role="alert">{error}</p>}
      {!loading && !error && rolesStatus === 'error' && <div className="worlds-role-notice" role="status">
        <p>Não foi possível confirmar seus papéis nos sistemas.</p>
        {onRetryRoles && <button type="button" aria-label="Tentar carregar papéis novamente" onClick={onRetryRoles}>Tentar novamente</button>}
      </div>}
      {!loading && !error && systems.length === 0 && (
        <div className="worlds-empty">
          <svg viewBox="0 0 80 80" fill="none" aria-hidden="true"><path d="M20 65V30a20 20 0 0 1 40 0v35M27 65V30a13 13 0 0 1 26 0v35M12 65h56M40 29v20m-10-10h20" stroke="currentColor" /></svg>
          <span className="worlds-overline">O PRIMEIRO PASSO É SEU</span>
          <h2>Toda ponte leva a uma história.</h2>
          <p>Crie seu primeiro sistema, reúna seu grupo e descubra o que existe do outro lado.</p>
          <button type="button" className="worlds-primary" onClick={onCreate}>Criar meu primeiro sistema <span aria-hidden="true">↗</span></button>
        </div>
      )}
      {!loading && !error && systems.length > 0 && (
        <>
        <p className="worlds-filter-result" role="status">{filteredSystems.length === 0 ? 'Nenhum sistema corresponde à busca e aos filtros selecionados.' : ''}</p>
        <ul className="worlds-grid" aria-label="Sistemas disponíveis" role="list">
          {filteredSystems.map((system, index) => {
            const role = rolesStatus === 'ready' ? systemRoles?.get(system.id) : undefined;
            return (
            <li className={`worlds-stop${system.is_active === false ? ' worlds-stop-archived' : ''}`} key={system.id}>
              <article className={`worlds-destination worlds-tone-${index % 4}`}>
                <div className={`worlds-cover${system.cover_image_path ? '' : ' worlds-cover-fallback'}`} aria-hidden="true">
                  {system.cover_image_path
                    ? <img src={getGameSystemCoverUrl(system.cover_image_path) ?? undefined} alt="" loading="lazy" style={{ objectPosition: `${system.cover_focus_x ?? 50}% ${system.cover_focus_y ?? 50}%` }} />
                    : <><svg className="worlds-cover-bridge" viewBox="0 0 160 90" fill="none"><path d="m60 0-50 90M70 0 45 90M80 0v90M90 0l25 90M100 0l50 90M60 0h40" stroke="currentColor" /></svg><span className="worlds-cover-name">ᛒᛁᚠᚱᛟᛊᛏ</span></>}
                </div>
                <div className="worlds-destination-heading">
                  <span className="worlds-mode">{system.is_active === false ? 'Em pausa' : system.play_mode?.map((mode, index) => <span key={mode}>{index > 0 && ' · '}<UiIcon name={mode === 'voice' ? 'microphone' : 'text'} /> {mode === 'voice' ? 'Voz' : 'Texto'}</span>)}</span>
                  {(ownerSystemIds.has(system.id) || isPlatformAdmin) && <button type="button" className="worlds-manage" aria-label={`Gerenciar ${system.name}`} title="Gerenciar sistema" onClick={() => onManage?.(system.id)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/><path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 0 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 0 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V2a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 0 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z"/></svg>
                  </button>}
                </div>
                <div className="worlds-destination-content">
                  <h2 title={system.name}>{system.name}</h2>
                  <span className="worlds-membership-role">{rolesStatus === 'loading' ? 'Verificando papel…' : rolesStatus === 'error' ? 'Papel indisponível' : role ? `Seu papel: ${roleLabels[role]}` : 'Sem vínculo confirmado'}</span>
                  <p>{system.is_active === false ? 'Este sistema está em pausa.' : system.description || 'Este sistema ainda não tem uma descrição.'}</p>
                  <div className="worlds-card-footer">
                    <div className="worlds-metadata">
                      {(system.tags ?? []).slice(0, 2).map((tag) => <span key={tag.slug}>{tag.label}</span>)}
                      {(system.tags?.length ?? 0) > 2 && <span>+{(system.tags?.length ?? 0) - 2}</span>}
                    </div>
                    {system.is_active === false
                      ? <span className="worlds-unavailable">Aventura indisponível</span>
                      : <button type="button" className="worlds-enter" aria-label={`Jogar no sistema ${system.name}`} onClick={() => onEnter(system.id)}>
                        Jogar
                      </button>}
                  </div>
                </div>
              </article>
            </li>
            );
          })}
          <li className="worlds-new-system">
            <button type="button" onClick={onCreate} aria-label="Criar novo sistema">
              <span className="worlds-new-system-symbol" aria-hidden="true">+</span>
              <strong>Um mundo à sua maneira.</strong>
              <span>Transforme sua próxima ideia em uma aventura.</span>
              <span className="worlds-new-system-action">Criar novo sistema <span aria-hidden="true">↗</span></span>
            </button>
          </li>
        </ul>
        </>
      )}
    </section>
  );
}
