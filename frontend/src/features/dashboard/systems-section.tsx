'use client';
import{AdmissionLauncher}from'../system-community/community-requests';

import { useId, useRef, useState } from 'react';
import { getGameSystemCoverUrl, type GameSystem, type SystemRole } from '../../api';
import { filterDashboardSystems, type SystemFilters } from './system-filters';
import { SystemsSkeleton } from './systems-skeleton';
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
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const filterDialog = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedThemes, setSelectedThemes] = useState<string[]>([]);
  const [visibility, setVisibility] = useState<SystemFilters['visibility']>('all');
  const [selectedMode, setSelectedMode] = useState<SystemFilters['mode']>('all');
  const themes = [...new Map(systems.flatMap(system => system.tags ?? []).map(tag => [tag.slug, tag])).values()].sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  const activeFilterCount = selectedThemes.length + Number(visibility !== 'all') + Number(selectedMode !== 'all');
  const filteredSystems = filterDashboardSystems(systems, { query, themes: selectedThemes, visibility, mode: selectedMode });

  function toggleTheme(slug: string) { setSelectedThemes(current => current.includes(slug) ? current.filter(theme => theme !== slug) : [...current, slug]); }
  function clearFilters() { setQuery(''); setSelectedThemes([]); setVisibility('all'); setSelectedMode('all'); searchInput.current?.focus(); }
  function openFilters() { filterDialog.current?.showModal(); setFiltersOpen(true); }
  function closeFilters() { filterDialog.current?.close(); setFiltersOpen(false); filterTrigger.current?.focus(); }

  return (
    <section className="worlds-section" aria-labelledby="systems-title">
      <div className="worlds-section-heading">
        <div>
          <h1 id="systems-title">Explorar sistemas</h1>
          <p>Descubra mundos e escolha sua próxima aventura.</p>
        </div>
      </div>
      {!loading && !error && systems.length > 0 && <div className="worlds-search-area" role="search" aria-label="Localizar sistemas" onKeyDown={event => {
        if (event.key === 'Escape' && filtersOpen) { event.preventDefault(); closeFilters(); }
      }}>
        <div className="worlds-search-bar">
          <label className="worlds-search-label" htmlFor={`${id}-search`}>Buscar sistemas</label>
          <input id={`${id}-search`} ref={searchInput} type="search" value={query} placeholder="Pesquisar sistemas…" onChange={event => setQuery(event.target.value)} />
          <button type="button" className="worlds-filter-trigger" ref={filterTrigger} aria-label="Filtrar sistemas" aria-haspopup="dialog" aria-expanded={filtersOpen} aria-controls={`${id}-filters`} aria-describedby={activeFilterCount ? `${id}-filter-count` : undefined} onClick={openFilters}>
            <UiIcon name="filter" />{activeFilterCount > 0 && <span className="worlds-filter-active" aria-hidden="true" />}
          </button>
        </div>
        <dialog className="worlds-filter-panel" ref={filterDialog} id={`${id}-filters`} aria-modal="true" aria-labelledby={`${id}-filters-title`} aria-describedby={`${id}-filters-help`} onCancel={event => { event.preventDefault(); closeFilters(); }} onClose={() => setFiltersOpen(false)} onClick={event => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeFilters();
        }}>
          <div className="worlds-filter-panel-heading">
            <div className="worlds-filter-runes" aria-hidden="true">ᛒ ᛁ ᚠ ᚱ ᛟ ᛊ ᛏ</div>
            <h2 id={`${id}-filters-title`}><UiIcon name="filter" /> Refinar busca</h2>
            <p id={`${id}-filters-help`}>Encontre a próxima história do seu grupo.</p>
            <button type="button" className="worlds-filter-close" aria-label="Fechar filtros" onClick={closeFilters}><UiIcon name="close" /></button>
          </div>
          <fieldset><legend><UiIcon name="tag" /> Temáticas</legend>
            <p className="worlds-filter-help">Selecione uma ou mais temáticas.</p>
            <div className="worlds-filter-options">{themes.map(theme => <label className="worlds-filter-choice" key={theme.slug}>
              <input type="checkbox" checked={selectedThemes.includes(theme.slug)} onChange={() => toggleTheme(theme.slug)} /><span>{theme.label}</span>
            </label>)}</div>
            {themes.length === 0 && <p className="worlds-filter-help">Nenhuma temática informada nos sistemas disponíveis.</p>}
          </fieldset>
          <fieldset><legend><UiIcon name="lock" /> Acesso</legend>
            <div className="worlds-filter-options">{([['all', 'Todos'], ['public', 'Públicos'], ['private', 'Privados']] as const).map(([value, label]) => <label className="worlds-filter-choice" key={value}>
              <input type="radio" name={`${id}-visibility`} value={value} checked={visibility === value} onChange={() => setVisibility(value)} /><UiIcon name={value === 'all' ? 'users' : value === 'public' ? 'unlock' : 'lock'} /><span>{label}</span>
            </label>)}</div>
            <p className="worlds-filter-help">Sistemas privados podem exigir senha, convite ou aprovação.</p>
          </fieldset>
          <fieldset><legend><UiIcon name="message" /> Modalidade</legend>
            <div className="worlds-filter-options">{([['all', 'Todas'], ['text', 'Texto'], ['voice', 'Voz']] as const).map(([value, label]) => <label className="worlds-filter-choice" key={value}>
              <input type="radio" name={`${id}-mode`} value={value} checked={selectedMode === value} onChange={() => setSelectedMode(value)} /><UiIcon name={value === 'all' ? 'message' : value === 'text' ? 'text' : 'microphone'} /><span>{label}</span>
            </label>)}</div>
            <p className="worlds-filter-help">Sistemas de texto e voz aparecem nas duas opções.</p>
          </fieldset>
          <div className="worlds-filter-panel-footer"><button type="button" className="worlds-filter-done" onClick={closeFilters}><UiIcon name="search" /> Ver resultados</button></div>
        </dialog>
        {(query || activeFilterCount > 0) && <div className="worlds-active-filters" aria-label="Filtros ativos">
          {activeFilterCount > 0 && <span className="worlds-search-label" id={`${id}-filter-count`}>{activeFilterCount} {activeFilterCount === 1 ? 'filtro ativo' : 'filtros ativos'}</span>}
          {selectedThemes.map(slug => <button type="button" className="worlds-active-filter" key={slug} aria-label={`Remover temática ${themes.find(theme => theme.slug === slug)?.label ?? slug}`} onClick={() => { toggleTheme(slug); filterTrigger.current?.focus(); }}>{themes.find(theme => theme.slug === slug)?.label ?? slug}<UiIcon name="close" /></button>)}
          {visibility !== 'all' && <button type="button" className="worlds-active-filter" aria-label={`Remover filtro de acesso ${visibility === 'public' ? 'Públicos' : 'Privados'}`} onClick={() => { setVisibility('all'); filterTrigger.current?.focus(); }}>{visibility === 'public' ? 'Públicos' : 'Privados'}<UiIcon name="close" /></button>}
          {selectedMode !== 'all' && <button type="button" className="worlds-active-filter" aria-label={`Remover filtro de modalidade ${selectedMode === 'text' ? 'Texto' : 'Voz'}`} onClick={() => { setSelectedMode('all'); filterTrigger.current?.focus(); }}>{selectedMode === 'text' ? 'Texto' : 'Voz'}<UiIcon name="close" /></button>}
          <button type="button" className="worlds-clear-filters" onClick={clearFilters}>Limpar filtros</button>
        </div>}
      </div>}
      {loading && (
        <>
          <div className="worlds-search-area" aria-hidden="true">
            <div className="worlds-search-bar"><span className="loading-skeleton-block worlds-placeholder-query" /><span className="loading-skeleton-block worlds-placeholder-filter" /></div>
          </div>
          <SystemsSkeleton />
        </>
      )}
      {error && <p className="worlds-error" role="alert">{error}</p>}
      {(loading || error) && <div className="worlds-load-actions"><button type="button" className="worlds-primary" onClick={onCreate}>Criar sistema</button></div>}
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
                  </div>{rolesStatus==='ready'&&!role&&!isPlatformAdmin&&system.is_active!==false&&system.access_mode==='approval'&&<AdmissionLauncher systemId={system.id}/>}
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
