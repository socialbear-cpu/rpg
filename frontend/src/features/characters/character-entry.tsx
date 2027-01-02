'use client';

import { useLobbyAccess } from './use-lobby-access';
import { BifrostLoading } from '../loading/bifrost-loading';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createSystemCharacter, getCharacterExperience, getCharacterSheet, getGameSystems, getMySystemMemberships, getSystemCharacters, requestSystemAccess, respondToSocialInvitation, type CharacterSheetDefinition, type GameSystem, type SystemCharacter, type SystemMemberships } from '../../api';
import { CharacterForm } from './character-form';
import { ApiError } from '../../api/client';
import { CharacterGallery } from './character-gallery';
import { AppHeader } from '../shell/app-header';
import { PageNavigation } from '../shell/page-navigation';
import { UiIcon } from '../shell/ui-icon';
import './characters.css';
import { CharacterCreationPage } from './character-creation-page';
import { CharacterCreationRequests } from './character-creation-requests';
import { definitionToLegacyFields } from '../character-sheet/sheet-views';
import { InviteFriendControl } from '../social/invite-friend-control';
import Link from 'next/link';
import{AdmissionLauncher}from'../system-community/community-requests';
import type { CreationRollSubmission } from '@rpg/contracts/http/creation';

export function CharacterEntry({ systemId, push, invitationId = null, invitationChatId = null }: { systemId: string; push: (path: string) => void; invitationId?: string | null; invitationChatId?: string | null }) {
  const generation = useRef(0);
  const [sheetLoadErrors, setSheetLoadErrors] = useState<Record<string, true>>({});
  const [system, setSystem] = useState<GameSystem | null>(null);
  const [definition, setDefinition] = useState<CharacterSheetDefinition | null>(null);
  const [publicationId, setPublicationId] = useState<string>();
  const [characterDefinitions,setCharacterDefinitions]=useState<Record<string,CharacterSheetDefinition>>({});
  const [characters, setCharacters] = useState<SystemCharacter[]>([]);
  const [experienceByCharacterId, setExperienceByCharacterId] = useState<Record<string, number>>({});
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [returnToGallery, setReturnToGallery] = useState(false);
  const { setAccess, canConfigureRooms } = useLobbyAccess(systemId, !loading);
  const [creating, setCreating] = useState(false);
  const [creationPending, setCreationPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [accessRequired, setAccessRequired] = useState(false);
  const [accessPassword, setAccessPassword] = useState('');
  const [accessSaving, setAccessSaving] = useState(false);
  const [accessError, setAccessError] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    generation.current++;
    setLoading(true);
    setDefinition(null);
    setCharacters([]);
    setCharacterDefinitions({});
    setSelectedCharacterId(null);
    setAccessPassword('');
    setAccessError('');
    setAccessRequired(false);
    setCreating(false);
    setSaving(false);
    setSheetLoadErrors({});
    setCreationPending(false);
    setError(null);
    let cancelled = false;
    async function load() {
      try {
        const systemsResult = await getGameSystems();
        if (cancelled) return;
        const activeSystem = systemsResult.systems.find((item) => item.id === systemId);
        if (!activeSystem) throw new Error('SYSTEM_UNAVAILABLE');
        setSystem(activeSystem);
        setExperienceByCharacterId({});
        let memberships: SystemMemberships | null = null;
        try {
          memberships = await getMySystemMemberships();
        } catch (membershipError) {
          if (!activeSystem.is_public) throw membershipError;
        }
        if (cancelled) return;
        setAccess(memberships);
        if (!activeSystem.is_public && !memberships?.is_platform_admin && !memberships?.memberships.some((membership) => membership.game_system_id === systemId)) {
          setAccessRequired(true);
          return;
        }
        await loadSystemContent(() => cancelled, activeSystem.modules?.experience !== false);
      } catch {
        if (!cancelled) setError('Não foi possível carregar a ficha e os personagens deste sistema.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; generation.current++; };
  }, [systemId, loadAttempt]);

  function denied(reason: unknown) {
    if (!(reason instanceof ApiError) || ![401, 403, 404].includes(reason.status)) return false;
    generation.current++;
    setCreating(false);
    setSaving(false);
    setDefinition(null);
    setCharacters([]);
    setReturnToGallery(true);
    setError('Acesso indisponível. Verifique sua entrada no sistema antes de continuar.');
    return true;
  }

  useEffect(() => {
    if (!creating || saving) return;
    let active = true;
    const check = () => void getSystemCharacters(systemId).catch(reason => { if (active) denied(reason); });
    window.addEventListener('focus', check);
    return () => { active = false; window.removeEventListener('focus', check); };
  }, [creating, saving, systemId]);

  async function loadSystemContent(isCancelled: () => boolean = () => false, experienceEnabled = system?.modules?.experience !== false) {
    const [sheet, characterResult] = await Promise.all([
      getCharacterSheet(systemId),
      getSystemCharacters(systemId),
    ]);
    if (!isCancelled()) {
      const activeCharacters = characterResult.characters.filter((character) => character.status === 'active' && character.game_system_id === systemId);
      setDefinition(sheet.definition);
      setPublicationId(sheet.publication_id);
      setCharacters(activeCharacters);
      setCharacterDefinitions({});
      void Promise.allSettled(activeCharacters.map(c=>getCharacterSheet(systemId,c.id))).then(results=>{if(isCancelled())return;setCharacterDefinitions(current=>({...current,...Object.fromEntries(results.flatMap((result,index)=>result.status==='fulfilled'?[[activeCharacters[index]!.id,result.value.definition]]:[]))}));});
      setExperienceByCharacterId({});
      if (!experienceEnabled) return;
      void Promise.allSettled(activeCharacters.map((character) => getCharacterExperience(character.id))).then((results) => {
        if (isCancelled()) return;
        const levels = results.flatMap((result, index) => result.status === 'fulfilled'
          ? [[activeCharacters[index]!.id, result.value.level] as const]
          : []);
        setExperienceByCharacterId(Object.fromEntries(levels));
      });
    }
  }

  async function acceptEntryInvitation(){if(!invitationId||accessSaving)return;setAccessSaving(true);setAccessError('');try{await respondToSocialInvitation(invitationId,'accept');await loadSystemContent();setAccessRequired(false);}catch(reason){setAccessError(reason instanceof Error?reason.message:'Não foi possível aceitar o convite.');}finally{setAccessSaving(false);}}

  async function submitAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAccessSaving(true);
    setAccessError('');
    try {
      await requestSystemAccess(systemId, accessPassword);
      setLoading(true);
      await loadSystemContent();
      setAccessRequired(false);
      setAccessPassword('');
    } catch (error) {
      setAccessError(error instanceof Error ? error.message : 'Não foi possível validar a senha.');
    } finally {
      setLoading(false);
      setAccessSaving(false);
    }
  }

  async function loadNewCharacterDefinition(characterId: string, request = generation.current) {
    try {
      const sheet = await getCharacterSheet(systemId, characterId);
      if (request !== generation.current) return;
      setCharacterDefinitions(current => ({ ...current, [characterId]: sheet.definition }));
      setSheetLoadErrors(current => {
        const remaining = { ...current };
        delete remaining[characterId];
        return remaining;
      });
    } catch {
      if (request === generation.current) setSheetLoadErrors(current => ({ ...current, [characterId]: true }));
    }
  }

  async function createCharacter(characterName: string, attributes: Record<string, unknown>, template?: string, rolls?: CreationRollSubmission) {
    setError(null);
    setSaving(true);
    const request = generation.current;
    try {
      const result = await createSystemCharacter(systemId, { character_name: characterName, attributes, creation_template: template, creation_rolls: rolls });
      if (request !== generation.current) return;
      if ('request_id' in result) {
        setCreationPending(true);
        setCreating(false);
        setSaving(false);
        return;
      }
      const { character } = result;
      setCreationPending(false);
      setCharacters((current) => [...current, character]);
      void loadNewCharacterDefinition(character.id, request);
      setSelectedCharacterId(character.id);
      if (system?.modules?.experience !== false) void getCharacterExperience(character.id).then(({ level }) => {
        if (request !== generation.current) return;
        setExperienceByCharacterId((current) => ({ ...current, [character.id]: level }));
      }).catch(() => undefined);
      setCreating(false);
      setSaving(false);
      if (invitationId && invitationChatId) await enterWithCharacter(character.id);
    } catch (error) {
      if (request !== generation.current) return;
      if (denied(error)) return;
      setError(error instanceof Error ? error.message : 'Não foi possível criar o personagem.');
      setSaving(false);
    }
  }

  async function enterWithCharacter(characterId: string) {
    if (invitationId && invitationChatId) {
      try {
        await respondToSocialInvitation(invitationId, 'accept', characterId);
        push(`/systems/${encodeURIComponent(systemId)}/home/${encodeURIComponent(characterId)}?chatId=${encodeURIComponent(invitationChatId)}`);
      } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível concluir sua entrada no chat.'); }
      return;
    }
    push(`/systems/${encodeURIComponent(systemId)}/home/${encodeURIComponent(characterId)}`);
  }

  if (loading) return <main className="character-entry-page"><AppHeader activeItem="Meus Sistemas" /><BifrostLoading variant="screen" label="Carregando sistema..." /></main>;
  if (system && accessRequired) return <main className="character-entry-page character-access-page">
    <AppHeader activeItem="Meus Sistemas" />
    <PageNavigation backHref="/dashboard" backLabel="Voltar aos sistemas" />
    <section className="character-access-card" aria-labelledby="character-access-title">
      <span className="character-entry-eyebrow">{system.name}</span>
      <h1 id="character-access-title">Acesso protegido</h1>
      <p>{system.access_mode==='approval'?'Solicite aprovação da administração para participar.':system.access_mode==='invite_only'?'Aceite um convite válido enviado a você para participar.':'Informe a senha deste sistema para entrar e participar.'}</p>
      {(!system.access_mode||system.access_mode==='password')&&<form onSubmit={(event) => void submitAccess(event)}>
        <label className="character-form-field"><span>Senha do sistema</span>
          <input type="password" autoComplete="current-password" maxLength={72} required value={accessPassword} onChange={(event) => setAccessPassword(event.target.value)} />
        </label>
        {accessError && <p role="alert" className="character-form-error">{accessError}</p>}
        <button type="submit" className="character-primary-button" disabled={accessSaving}>{accessSaving ? 'Validando...' : 'Entrar no sistema'}</button>
      </form>}{invitationId&&<button type="button" disabled={accessSaving} onClick={()=>void acceptEntryInvitation()}>Aceitar convite</button>}{system.access_mode==='approval'&&<AdmissionLauncher systemId={systemId}/ >}{accessError&&system.access_mode!=='password'&&<p role="alert">{accessError}</p>}
    </section>
  </main>;
  if (!system || !definition) return <main className="character-entry-page">
    <AppHeader activeItem="Meus Sistemas" />
    <PageNavigation backHref="/dashboard" backLabel="Voltar ao dashboard" />
    <p role="alert">{error ?? 'Não foi possível carregar a ficha e os personagens deste sistema.'}</p>
    <button type="button" className="character-secondary-button" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Tentar novamente</button>
  </main>;
  if (creating) return <CharacterCreationPage systemName={system.name}>
    <CharacterForm definition={definition} error={error} saving={saving} onSubmit={createCharacter} onCancel={() => { setReturnToGallery(true); setLoading(true); setLoadAttempt(n => n + 1); }}
      rollScope={definition.creation?.rolls?.length && publicationId ? { systemId, publicationId } : undefined} />
  </CharacterCreationPage>;
  return <CharacterGallery focusCreate={returnToGallery} systemName={system.name} fields={definitionToLegacyFields(definition)} fieldsByCharacterId={Object.fromEntries(Object.entries(characterDefinitions).map(([id,sheet])=>[id,definitionToLegacyFields(sheet)]))} characters={characters} selectedCharacterId={selectedCharacterId} experienceByCharacterId={experienceByCharacterId} onCreate={() => { setReturnToGallery(false); setError(null); setCreating(true); }} onEnter={(characterId) => void enterWithCharacter(characterId)} headerAction={<>
    {creationPending && <p role="status">Pedido de criação enviado para aprovação.</p>}
    <CharacterCreationRequests key={systemId} systemId={systemId} submitted={creationPending} onApproved={() => {
      const request = generation.current;
      void loadSystemContent(() => request !== generation.current).catch(() => undefined);
    }} />
    {Object.keys(sheetLoadErrors).map(characterId => <div key={characterId}><p role="alert">Não foi possível carregar a ficha do novo personagem. {characters.find(character => character.id === characterId)?.character_name}</p><button type="button" onClick={()=>void loadNewCharacterDefinition(characterId)}>Tentar carregar ficha novamente</button></div>)}
    {canConfigureRooms && <Link className="gallery-action" aria-label="Configurações de chats" title="Configurações de chats"
      href={`/dashboard/systems/${encodeURIComponent(systemId)}/manage#localities`}>
      <UiIcon name="rune-chat" />
    </Link>}
    <InviteFriendControl systemId={systemId} runic />
  </>} />;
}
