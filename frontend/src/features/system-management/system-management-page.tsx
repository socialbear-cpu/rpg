'use client';
import {lazy,Suspense,useEffect,useRef} from 'react';
import {useParams,useRouter} from 'next/navigation';
import {AppHeader} from '../shell/app-header';
import {PageNavigation} from '../shell/page-navigation';
import {BifrostLoading} from '../loading/bifrost-loading';
import {ManagementState} from './management-state';
import {anchoredTopics, communityTopics, gameTopics, managementAnchor, managementTopics, type CommunityTopic, type GameTopic, type ManagementCategory, type StoreTopic} from './management-sections';
import {ManagementSidebar} from './management-sidebar';
import {ManagementDraftsProvider,useManagementDrafts} from './management-drafts-provider';
import {useManagementNavigation} from './use-management-navigation';
import {useSystemManagement} from './use-system-management';
import '../system-creation/system-creation.css';
import './system-management-page.css';
import './system-administration.css';
import './system-management-controls.css';
const SystemSheetEditor=lazy(()=>import('../system-creation/system-sheet-editor').then(m=>({default:m.SystemSheetEditor})));
const SystemStoreAdmin=lazy(()=>import('../store/store-management').then(m=>({default:m.StoreManagement})));
const CommunitySection=lazy(()=>import('../system-community/community-section').then(m=>({default:m.CommunitySection})));
const SystemEventsCard=lazy(()=>import('../system-events/events-agenda').then(m=>({default:m.EventsAgenda})));
const AdministrativePeople=lazy(()=>import('./administrative-people').then(m=>({default:m.AdministrativePeople})));
const AdministrativeOverviewSection=lazy(()=>import('./administrative-overview').then(m=>({default:m.AdministrativeOverviewSection})));
const SystemLocalities=lazy(()=>import('./system-localities').then(m=>({default:m.SystemLocalities})));
const ManagementGameSection=lazy(()=>import('./sections/management-game-section').then(m=>({default:m.ManagementGameSection})));
const ManagementSettingsSection=lazy(()=>import('./sections/management-settings-section').then(m=>({default:m.ManagementSettingsSection})));
export function SystemManagementPage(){
 const {systemId}=useParams<{systemId:string}>();
 return <ManagementSession key={systemId} systemId={systemId} />;
}
function ManagementSession({systemId}:{systemId:string}) {
 const management = useSystemManagement(systemId);
 const context = management.context;
 const role = context?.access.memberships.find(member => member.game_system_id === systemId)?.role;
 const scope = JSON.stringify([role, context?.access.is_platform_admin, context?.capabilities]);
 return <ManagementDraftsProvider key={scope}><ManagementWorkspace systemId={systemId} management={management}/></ManagementDraftsProvider>;
}
function ManagementWorkspace({systemId,management}:{systemId:string;management:ReturnType<typeof useSystemManagement>}){
 const router=useRouter();
 const drafts=useManagementDrafts();
 const {state,error,context,reload,updateSystemDetails}=management;
 const restricted = useRef<HTMLHeadingElement>(null);
 useEffect(() => { if (state === 'forbidden') restricted.current?.focus(); }, [state]);
 const gameSystem=context?.system ?? null,access=context?.access ?? null,capabilities=context?.capabilities;
 const canEditOwnerSettings=Boolean(capabilities?.manageSettings);
 const roomsOnly=Boolean(capabilities?.enter&&!capabilities.manageSettings);
 const {section,topic,selectSection:selectCategory}=useManagementNavigation(roomsOnly);
 const activeCategory = roomsOnly ? 'localities' : section;
 const isOwner = Boolean(access?.memberships.some(member => member.game_system_id === systemId && member.role === 'owner'));
 const experienceEnabled = gameSystem?.modules?.experience !== false;
 const economyEnabled = gameSystem?.modules?.economy !== false;
 const topics = {
   ...managementTopics,
   localities: managementTopics.localities?.filter(([id]) => id !== 'map' || capabilities?.organizeLocalities),
   game: gameTopics.filter(([id]) => {
     if (id === 'experience') return experienceEnabled;
     if (id === 'currencies') return isOwner && economyEnabled;
     if (id === 'missions') return isOwner && gameSystem?.modules?.missions !== false;
     if (id === 'entities') return isOwner && gameSystem?.modules?.npcs !== false;
     return id !== 'rewards' || gameSystem?.modules?.daily_rewards !== false;
   }),
   community: communityTopics.filter(([id]) => id !== 'requests' || canEditOwnerSettings),
 };
 const selectedTopic = topics[activeCategory]?.some(([id]) => id === topic) ? topic : undefined;
 const activeTopic = selectedTopic ?? topics[activeCategory]?.[0]?.[0];
 function isVisibleCategory(category:ManagementCategory){return category===activeCategory;}
  return <div className="system-management-page">
    <AppHeader activeItem="Meus Sistemas" onLogout={drafts?.requestNavigation} />
    <PageNavigation backHref="/dashboard" replaceBack={activeCategory === 'localities' || state === 'forbidden'} backLabel="Voltar aos sistemas" />
    <main className="system-management-content">
      {state === 'loading' && <BifrostLoading variant="screen" label="Verificando acesso ao sistema…" />}
      {state === 'error' && <section className="system-management-state"><h1>Não foi possível abrir o gerenciamento</h1><ManagementState error={error} onRetry={reload}/></section>}
      {state === 'forbidden' && <section className="system-management-state"><span className="system-management-eyebrow">ACESSO RESTRITO</span>
        <h1 ref={restricted} tabIndex={-1}>{management.accessLost === 'sheet' ? 'Acesso à ficha indisponível' : management.accessLost === 'map' ? 'Acesso ao mapa indisponível' : 'Você não pode gerenciar este sistema'}</h1>
        <p>{management.accessLost ? 'A edição foi encerrada. Volte aos sistemas para consultar os acessos disponíveis.' : 'Sua conta não tem permissão para acessar estas configurações.'}</p>
        <button className="button secondary" type="button" onClick={() => router.replace('/dashboard')}>Voltar aos sistemas</button></section>}
      {state === 'ready' && gameSystem && <>
        {isOwner && <button type="button" className="button secondary" onClick={() => drafts?.requestNavigation(() => router.push(`/systems/${encodeURIComponent(systemId)}/characters`))}>Jogar com personagem</button>}
        <div className="system-management-layout">
          <ManagementSidebar name={gameSystem.name} section={activeCategory} topic={activeTopic} roomsOnly={roomsOnly} topics={topics} onNavigate={(section, nextTopic) => {
            if (section === activeCategory && nextTopic && nextTopic === selectedTopic) scrollToManagementTopic(section, nextTopic);
            else selectCategory(section, nextTopic);
          }} />
          <div className="system-management-workspace">
            <Suspense fallback={<BifrostLoading variant="panel" label="Carregando seção…" />}>
            <ManagementTopicPosition section={activeCategory} topic={selectedTopic} />
            {isVisibleCategory('localities') && <section className="system-management-section" id="localities" aria-labelledby="management-heading-localities"><ManagementPageHeading section="localities" title="Chat" description="Crie salas, configure vagas e permissões e organize os espaços em destaque no saguão." />
              {capabilities?.configureRooms
                ? <SystemLocalities onMapAccessLost={management.onMapAccessLost} mapSelected={selectedTopic === 'map'} onExitMap={() => selectCategory('localities')} isOwner={isOwner} key={systemId} systemId={systemId} allowOrganization={Boolean(capabilities?.organizeLocalities)} />
                : <p>Somente o dono do sistema pode gerenciar os chats.</p>}
            </section>}
            {isVisibleCategory('overview') && <section className="system-management-section" id="overview" aria-labelledby="management-heading-overview"><ManagementPageHeading section="overview" title="Visão geral" description="Edite a apresentação e acompanhe a atividade da campanha." /><AdministrativeOverviewSection system={gameSystem} onSaved={updateSystemDetails} onNavigate={selectCategory}/></section>}
            {isVisibleCategory('people') && <section className="system-management-section" id="people" aria-labelledby="management-heading-people"><ManagementPageHeading section="people" title="Pessoas e permissões" description="Consulte membros e personagens e gerencie o acesso ao sistema." />{canEditOwnerSettings&&<AdministrativePeople systemId={systemId}/>}</section>}
            {isVisibleCategory('game') && <section className="system-management-section" id="game" aria-labelledby="management-heading-game"><ManagementPageHeading section="game" title={topics.game.find(([id]) => id === activeTopic)?.[1] ?? "Regras e progressão"} />
              <ManagementGameSection systemId={systemId} name={gameSystem.name} area={activeTopic as GameTopic}
                experienceEnabled={experienceEnabled} isOwner={isOwner} />
            </section>}
            {isVisibleCategory('store') && <section className="system-management-section" id="store" aria-labelledby="management-heading-store"><ManagementPageHeading section="store" title={topics.store?.find(([id]) => id === activeTopic)?.[1] ?? "Loja do sistema"} />
              <SystemStoreAdmin key={systemId} systemId={systemId} area={activeTopic as StoreTopic} />
            </section>}
            {isVisibleCategory('sheet') && <section className="system-management-section" id="sheet" aria-labelledby="management-heading-sheet"><ManagementPageHeading section="sheet" title="Ficha de personagem" description="Defina os campos e a estrutura das fichas do sistema." />
              <div className="system-management-sheet-editor">{canEditOwnerSettings ? <SystemSheetEditor systemId={systemId} systemName={gameSystem.name} onAccessLost={management.onSheetAccessLost} /> : <p>Somente o Owner do sistema pode editar a ficha de personagem.</p>}</div>
            </section>}
            {isVisibleCategory('events') && <section className="system-management-section" id="events" aria-labelledby="management-heading-events"><ManagementPageHeading section="events" title="Eventos" description="Prepare os próximos encontros e atividades do seu sistema." /><SystemEventsCard systemId={systemId} canManage={canEditOwnerSettings} /></section>}
            {isVisibleCategory('community') && <section className="system-management-section" id="community" aria-labelledby="management-heading-community"><ManagementPageHeading section="community" title={topics.community.find(([id]) => id === activeTopic)?.[1] ?? "Comunidade"} /><CommunitySection key={systemId} systemId={systemId} canManage={canEditOwnerSettings} activeTopic={activeTopic as CommunityTopic}/></section>}
            {isVisibleCategory('settings') && <section className="system-management-section" id="settings" aria-labelledby="management-heading-settings"><ManagementPageHeading section="settings" title="Configurações" description="Controle o acesso e a disponibilidade do seu sistema." />
              <ManagementSettingsSection system={gameSystem} onSaved={updateSystemDetails} />
            </section>}
          </Suspense></div>
        </div>
      </>}
    </main>
  </div>;
}

const headingRunes: Record<ManagementCategory, string> = {
  overview: 'ᛒ', localities: 'ᚱ', events: 'ᚱ', community: 'ᚱ',
  sheet: 'ᚲ', game: 'ᛃ', store: 'ᛏ', people: 'ᛟ', settings: 'ᛟ',
};

function ManagementPageHeading({ section, title, description }: {
  section: ManagementCategory;
  title: string;
  description?: string;
}) {
  return <header className="system-management-section-heading">
    <span className="system-management-heading-rune" aria-hidden="true">{headingRunes[section]}</span>
    <div>
      <h1 id={`management-heading-${section}`}>{title}</h1>
      {description && <p>{description}</p>}
    </div>
  </header>;
}

function ManagementTopicPosition({ section, topic }: { section: ManagementCategory; topic?: string }) {
  useEffect(() => {
    if (topic) scrollToManagementTopic(section, topic);
  }, [section, topic]);
  return null;
}

function scrollToManagementTopic(section: ManagementCategory, topic: string) {
  const anchored = section === 'overview' || section === 'settings';
  const destination = document.getElementById(anchored && anchoredTopics[section].some(([id]) => id === topic)
    ? managementAnchor(section, topic) : section);
  if (!destination) return;
  destination.tabIndex = -1;
  destination.focus({ preventScroll: true });
  destination.scrollIntoView?.({ block: 'start' });
}
