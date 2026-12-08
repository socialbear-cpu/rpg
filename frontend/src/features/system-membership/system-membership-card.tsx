'use client';

import { useManagementDraft } from '../system-management/management-drafts-provider';
import { BifrostLoading } from '../loading/bifrost-loading';
import { StatusNotice } from '../shell/status-notice';

import { useEffect, useState, type FormEventHandler } from 'react';
import { searchSystemMembersByCharacterName, type SystemMemberCharacterSearchResult, type SystemMemberships } from '../../api';

type Props = {
  access: SystemMemberships;
  manageableSystems?: { game_system_id: string; game_system_name: string }[];
  busy: boolean;
  message: string | null;
  messageIsError: boolean;
  onAssign: (systemId: string, userId: string, isModerator: boolean) => void | Promise<boolean>;
};

export function SystemMembershipError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <article className="card system-membership-card">
    <div className="section-heading"><div><p className="eyebrow">ACESSO</p><h2>Cargos por sistema</h2></div><span className="step">03</span></div>
    <p className="notice error" role="alert">{message}</p>
    <button className="button secondary" type="button" onClick={onRetry}>Tentar novamente</button>
  </article>;
}

const roleLabels = { owner: 'Owner', mod: 'Mod', user: 'User' } as const;

export function SystemMembershipCard({ access, manageableSystems = [], busy, message, messageIsError, onAssign }: Props) {
  const ownerSystems = access.memberships.filter((membership) => membership.role === 'owner');
  const availableSystems = access.is_platform_admin ? manageableSystems : ownerSystems;
  const [selectedSystemId, setSelectedSystemId] = useState(availableSystems[0]?.game_system_id ?? '');
  const [memberQuery, setMemberQuery] = useState('');
  const [memberResults, setMemberResults] = useState<SystemMemberCharacterSearchResult[]>([]);
  const [selectedMember, setSelectedMember] = useState<SystemMemberCharacterSearchResult | null>(null);
  const [memberSearchLoading, setMemberSearchLoading] = useState(false);
  const [memberSearchError, setMemberSearchError] = useState('');
  const [resultsOpen, setResultsOpen] = useState(false);
  const [activeResult, setActiveResult] = useState(-1);
  const [isModerator, setIsModerator] = useState(true);
  const selectedSystem = availableSystems.find((membership) => membership.game_system_id === selectedSystemId) ?? availableSystems[0];
  const showResults = resultsOpen && !selectedMember && memberQuery.trim().length >= 2;

  function chooseMember(member: SystemMemberCharacterSearchResult) {
    setSelectedMember(member);
    setMemberQuery(`${member.character_name} — ${member.display_name}`);
    setResultsOpen(false);
    setActiveResult(-1);
  }

  useEffect(() => {
    const query = memberQuery.trim();
    if (!selectedSystem || selectedMember || query.length < 2) {
      setMemberResults([]);
      setMemberSearchLoading(false);
      setMemberSearchError('');
      return;
    }
    let active = true;
    const timeout = window.setTimeout(() => {
      setMemberSearchLoading(true);
      setMemberSearchError('');
      void searchSystemMembersByCharacterName(selectedSystem.game_system_id, query)
        .then((response) => { if (active) setMemberResults(response.results); })
        .catch(() => { if (active) { setMemberResults([]); setMemberSearchError('Não foi possível pesquisar personagens.'); } })
        .finally(() => { if (active) setMemberSearchLoading(false); });
    }, 250);
    return () => { active = false; window.clearTimeout(timeout); };
  }, [memberQuery, selectedMember, selectedSystem?.game_system_id]);

  useManagementDraft('member-role',{dirty:Boolean(selectedMember),saving:busy,save:async()=>{if(!selectedSystem||!selectedMember||busy)return false;const success=await onAssign(selectedSystem.game_system_id,selectedMember.user_id,isModerator);if(success){setSelectedMember(null);setMemberQuery('');}return Boolean(success);},discard:()=>{setSelectedMember(null);setMemberQuery('');}});
  const submit: FormEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    if (!selectedSystem || !selectedMember) return;
    void Promise.resolve(onAssign(selectedSystem.game_system_id, selectedMember.user_id, isModerator)).then(success=>{if(success){setSelectedMember(null);setMemberQuery('');}});
  };

  return <article className="card system-membership-card">
    <div className="section-heading"><div><p className="eyebrow">ACESSO</p><h2>Cargos por sistema</h2></div><span className="step">03</span></div>
    {access.is_platform_admin && <p className="daily-state" role="status">Administrador da plataforma, com acesso a todos os sistemas.</p>}
    {access.memberships.length === 0 && !access.is_platform_admin && <p className="card-copy">Você ainda não tem cargos em sistemas.</p>}
    <ul className="system-membership-list">
      {access.memberships.map((membership) => <li key={membership.game_system_id}>
        <span>{membership.game_system_name}</span>
        <span className={`membership-role membership-role-${membership.role}`}>{roleLabels[membership.role]}</span>
      </li>)}
    </ul>
    {availableSystems.length > 0 && <>
      <p className="card-copy">Como {access.is_platform_admin ? 'Admin global' : 'Owner'}, você pode conceder ou remover o cargo Mod de uma pessoa já associada ao seu sistema.</p>
      <StatusNotice message={message} isError={messageIsError} />
      <form className="system-membership-form" onSubmit={submit}>
        <label className="daily-field" htmlFor="membership-system">Sistema de RPG
          <select id="membership-system" value={selectedSystem?.game_system_id ?? ''} onChange={(event) => { setSelectedSystemId(event.target.value); setSelectedMember(null); setMemberQuery(''); }}>
        {availableSystems.map((membership) => <option key={membership.game_system_id} value={membership.game_system_id}>{membership.game_system_name}</option>)}
          </select>
        </label>
        <label className="daily-field system-member-search" htmlFor="membership-character-search" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setResultsOpen(false); }}>Personagem da pessoa
          <input
            id="membership-character-search"
            type="text"
            autoComplete="off"
            required
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showResults}
            aria-controls={showResults ? 'membership-character-results' : undefined}
            aria-activedescendant={showResults && activeResult >= 0 ? `membership-result-${activeResult}` : undefined}
            placeholder="Digite o nome do personagem"
            value={memberQuery}
            onFocus={() => setResultsOpen(true)}
            onChange={(event) => { setMemberQuery(event.target.value); setSelectedMember(null); setResultsOpen(true); setActiveResult(-1); }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') { event.preventDefault(); setResultsOpen(false); setActiveResult(-1); }
              else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && memberResults.length > 0) {
                event.preventDefault(); setResultsOpen(true);
                setActiveResult((current) => event.key === 'ArrowDown' ? (current + 1) % memberResults.length : (current <= 0 ? memberResults.length - 1 : current - 1));
              } else if (event.key === 'Enter' && showResults && memberResults[activeResult]) { event.preventDefault(); chooseMember(memberResults[activeResult]!); }
            }}
          />
          {showResults && <div className="system-member-search-results" id="membership-character-results" role="listbox" aria-label="Personagens encontrados">
            {memberSearchLoading && <BifrostLoading variant="inline" label="Pesquisando…" />}
            {!memberSearchLoading && memberSearchError && <span role="alert">{memberSearchError}</span>}
            {!memberSearchLoading && !memberSearchError && memberResults.length === 0 && <span role="status">Nenhum personagem encontrado.</span>}
            {!memberSearchLoading && memberResults.map((member, index) => <button id={`membership-result-${index}`} key={`${member.user_id}:${member.character_name}`} type="button" role="option" tabIndex={-1} aria-selected={activeResult === index} onClick={() => chooseMember(member)}><strong>{member.character_name}</strong><small>{member.display_name}</small></button>)}
          </div>}
          {selectedMember && <small className="system-member-search-selected">Selecionado: {selectedMember.character_name} · {selectedMember.display_name}</small>}
          {memberQuery.trim().length < 2 && <small>Digite ao menos 2 letras para pesquisar.</small>}
        </label>
        <label className="daily-active-toggle">
          <input type="checkbox" checked={isModerator} onChange={(event) => setIsModerator(event.target.checked)} />
          Tornar moderador (desmarque para remover Mod)
        </label>
        <div className="actions"><button className="button primary" type="submit" disabled={busy || !selectedSystem || !selectedMember}>
          {busy ? <BifrostLoading variant="inline" label="Salvando…" /> : 'Salvar cargo'}
        </button></div>
      </form>
    </>}
  </article>;
}
