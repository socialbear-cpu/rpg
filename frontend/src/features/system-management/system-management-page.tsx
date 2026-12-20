'use client';
import {lazy,Suspense} from 'react';
import {useParams,useRouter} from 'next/navigation';
import {signOut} from '../../supabase-auth';
import {AppHeader} from '../shell/app-header';
import {PageNavigation} from '../shell/page-navigation';
import {LoginBridge,LoginTabletopMark} from '../dashboard/login-identity';
import {BifrostLoading} from '../loading/bifrost-loading';
import {ManagementState} from './management-state';
import {managementSections,type ManagementCategory} from './management-sections';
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
 return <ManagementDraftsProvider key={systemId}><ManagementWorkspace key={systemId} systemId={systemId}/></ManagementDraftsProvider>;
}
function ManagementWorkspace({systemId}:{systemId:string}){
 const router=useRouter();
 const drafts=useManagementDrafts();
 const {state,error,context,reload,updateSystemDetails}=useSystemManagement(systemId);
 const gameSystem=context?.system ?? null,access=context?.access ?? null,capabilities=context?.capabilities;
 const canEditOwnerSettings=Boolean(capabilities?.manageSettings);
 const roomsOnly=Boolean(capabilities?.enter&&!capabilities.manageSettings);
 const {section:activeCategory,selectSection:selectCategory}=useManagementNavigation(roomsOnly);
 function isVisibleCategory(category:ManagementCategory){return roomsOnly?category==='localities':category===activeCategory;}
  return <main className="system-management-page">
    <LoginBridge />
    <AppHeader activeItem="Meus Sistemas" onLogout={()=>drafts?.requestNavigation(()=>{void signOut().then(()=>router.replace('/'));})} />
    <PageNavigation backHref="/dashboard" backLabel="Voltar aos sistemas" />
    <div className="system-management-content">
      {state === 'loading' && <BifrostLoading variant="screen" label="Verificando acesso ao sistema…" />}
      {state === 'error' && <section className="system-management-state"><h1>Não foi possível abrir o gerenciamento</h1><ManagementState error={error} onRetry={reload}/></section>}
      {state === 'forbidden' && <section className="system-management-state"><span className="system-management-eyebrow">ACESSO RESTRITO</span><h1>Você não pode gerenciar este sistema</h1><p>Somente o responsável pelo sistema ou um administrador da plataforma pode acessar estas configurações.</p><button className="button secondary" type="button" onClick={() => router.push('/dashboard')}>Voltar aos sistemas</button></section>}
      {state === 'ready' && gameSystem && <>
        <header className="system-management-header">
          <div>
            <p className="system-management-eyebrow">GERENCIAMENTO DO SISTEMA</p>
            <h1>{gameSystem.name}</h1>
            <p>Organize seu universo e prepare a próxima aventura.</p>
          </div>
          <div className="system-management-statuses" aria-label="Status do sistema">
            <span className={gameSystem.is_active ? 'system-management-status is-active' : 'system-management-status'}>{gameSystem.is_active ? 'Sistema ativo' : 'Sistema desativado'}</span>
            <span className="system-management-status">{gameSystem?.is_public ? 'Público' : 'Privado'}</span>
          </div>
        </header>
        <div className="system-management-layout">
          <aside className="system-management-sidebar">
            <p className="system-management-nav-label">ESPAÇO DO SISTEMA</p>
            <nav className="system-management-nav" aria-label="Seções de gerenciamento">
              {managementSections.filter(section => !roomsOnly || section.id === 'localities').map(({ id, label }) => <button key={id} className="system-management-nav-item" type="button" id={`management-tab-${id}`} aria-current={activeCategory === id ? 'page' : undefined} aria-pressed={activeCategory === id} aria-controls={activeCategory === id ? id : undefined} onClick={() => selectCategory(id)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><use href={`/images/ui-icons.svg#${id === 'localities' ? 'location' : `management-${id}`}`} /></svg>
                <span>{label}</span>
              </button>)}
            </nav>
            <div className="system-management-sidebar-note"><LoginTabletopMark /><p>Uma ponte entre mestres, jogadores e histórias.</p></div>
          </aside>
          <div className="system-management-workspace"><Suspense fallback={<BifrostLoading variant="panel" label="Carregando seção…" />}>
            {isVisibleCategory('localities') && <section className="system-management-section" id="localities" aria-labelledby="management-heading-localities"><header className="system-management-section-heading"><h2 id="management-heading-localities">Localidades</h2><p>Crie salas, configure vagas e permissões e organize os espaços em destaque no saguão.</p></header>
              {capabilities?.configureRooms
                ? <SystemLocalities key={systemId} systemId={systemId} allowOrganization={Boolean(capabilities?.organizeLocalities)} />
                : <p>Somente o dono do sistema pode gerenciar as localidades.</p>}
            </section>}
            {isVisibleCategory('overview') && <section className="system-management-section" id="overview" aria-labelledby="management-heading-overview"><header className="system-management-section-heading"><h2 id="management-heading-overview">Visão geral</h2><p>Acompanhe o sistema e prepare os próximos encontros.</p></header><AdministrativeOverviewSection system={gameSystem} onSaved={updateSystemDetails} onNavigate={selectCategory}/></section>}
            {isVisibleCategory('people') && <section className="system-management-section" id="people" aria-labelledby="management-heading-people"><header className="system-management-section-heading"><h2 id="management-heading-people">Pessoas e permissões</h2><p>Consulte membros e personagens e gerencie o acesso ao sistema.</p></header>{canEditOwnerSettings&&<AdministrativePeople systemId={systemId}/>}</section>}
            {isVisibleCategory('game') && <section className="system-management-section" id="game" aria-labelledby="management-heading-game"><header className="system-management-section-heading"><h2 id="management-heading-game">Regras e progressão</h2><p>Configure a experiência e as recompensas dos jogadores.</p></header>
              <ManagementGameSection systemId={systemId} name={gameSystem.name} economyEnabled={gameSystem.modules?.economy !== false}
                experienceEnabled={gameSystem.modules?.experience !== false} isOwner={Boolean(access?.memberships.some(member=>member.role==='owner'))} />
            </section>}
            {isVisibleCategory('store') && <section className="system-management-section" id="store" aria-labelledby="management-heading-store"><header className="system-management-section-heading"><h2 id="management-heading-store">Loja do sistema</h2><p>Gerencie o catálogo, os itens e as ofertas da sua loja.</p></header>
              <SystemStoreAdmin key={systemId} systemId={systemId} />
            </section>}
            {isVisibleCategory('sheet') && <section className="system-management-section" id="sheet" aria-labelledby="management-heading-sheet"><header className="system-management-section-heading"><h2 id="management-heading-sheet">Ficha de personagem</h2><p>Defina os campos e a estrutura das fichas do sistema.</p></header>
              <div className="system-management-sheet-editor">{canEditOwnerSettings ? <SystemSheetEditor systemId={systemId} systemName={gameSystem.name} /> : <p>Somente o Owner do sistema pode editar a ficha de personagem.</p>}</div>
            </section>}
            {isVisibleCategory('events') && <section className="system-management-section" id="events" aria-labelledby="management-heading-events"><header className="system-management-section-heading"><h2 id="management-heading-events">Eventos</h2><p>Prepare os próximos encontros e atividades do seu sistema.</p></header><SystemEventsCard systemId={systemId} canManage={canEditOwnerSettings} /></section>}
            {isVisibleCategory('community') && <section className="system-management-section" id="community" aria-labelledby="management-heading-community"><header className="system-management-section-heading"><h2 id="management-heading-community">Comunidade</h2><p>Publique avisos, regras e acompanhe a campanha com seu grupo.</p></header><CommunitySection key={systemId} systemId={systemId} canManage={canEditOwnerSettings}/></section>}
            {isVisibleCategory('settings') && <section className="system-management-section" id="settings" aria-labelledby="management-heading-settings"><header className="system-management-section-heading"><h2 id="management-heading-settings">Configurações</h2><p>Controle o acesso e a disponibilidade do seu sistema.</p></header>
              <ManagementSettingsSection system={gameSystem} onSaved={updateSystemDetails} />
            </section>}
          </Suspense></div>
        </div>
      </>}
    </div>
  </main>;
}
