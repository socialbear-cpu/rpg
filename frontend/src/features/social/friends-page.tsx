'use client';

import { BifrostLoading } from '../loading/bifrost-loading';

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getMyFriends, getSocialInvitations, removeMyFriend, respondToFriendRequest, respondToSocialInvitation, searchSocialProfiles, sendFriendRequest, type FriendshipList, type SocialInvitationList, type SocialProfile } from '../../api';
import { hasSession } from '../../supabase-auth';
import { AppHeader } from '../shell/app-header';
import { friendRequestState } from './friend-state';
import { FriendActions } from './friend-actions';
import './friends-page.css';

type ListSource = 'friends' | 'invitations';
type FriendsTab = 'friends' | 'requests' | 'invitations';
const friendsTabs: FriendsTab[] = ['friends', 'requests', 'invitations'];

export function FriendsPage() {
  const router = useRouter();
  const [friends, setFriends] = useState<FriendshipList>({ friends: [], incoming_requests: [], outgoing_requests: [] });
  const [invitations, setInvitations] = useState<SocialInvitationList>({ owner_approvals: [], recipient_invitations: [] });
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SocialProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [emptySearchQuery, setEmptySearchQuery] = useState<string | null>(null);
  const [loading, setLoading] = useState({ friends: true, invitations: true });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadErrors, setLoadErrors] = useState<{ friends: string | null; invitations: string | null }>({ friends: null, invitations: null });
  const [notice, setNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FriendsTab>('friends');
  const latestLoad = useRef({ friends: 0, invitations: 0 });
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (error) alert.current?.focus(); }, [error]);
  const load = useCallback(async (source: ListSource, silent = false) => {
    const request = ++latestLoad.current[source];
    if (!silent) setLoading(current => ({ ...current, [source]: true }));
    let failure: string | null = null;
    try {
      if (source === 'friends') {
        const graph = await getMyFriends();
        if (request === latestLoad.current[source]) setFriends(graph);
      } else {
        const inbox = await getSocialInvitations();
        if (request === latestLoad.current[source]) setInvitations(inbox);
      }
    } catch {
      failure = source === 'friends' ? 'Não foi possível carregar amigos e pedidos.' : 'Não foi possível carregar os convites para jogos.';
    }
    if (request !== latestLoad.current[source]) return;
    setLoadErrors(current => ({ ...current, [source]: failure }));
    setLoading(current => ({ ...current, [source]: false }));
  }, []);
  useEffect(() => {
    if (!hasSession()) { router.replace('/'); return; }
    const refresh = (silent: boolean) => {
      void load('friends', silent);
      void load('invitations', silent);
    };
    refresh(false);
    const refreshWhenVisible = () => { if (document.visibilityState === 'visible') refresh(true); };
    const timer = window.setInterval(refreshWhenVisible, 15000);
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      latestLoad.current.friends++;
      latestLoad.current.invitations++;
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [load, router]);
  async function search(event: FormEvent) {
    event.preventDefault(); setError(null); setNotice(null);
    setSearching(true); setEmptySearchQuery(null); setResults([]);
    try {
      const found = await searchSocialProfiles(query);
      setResults(found.results);
      setEmptySearchQuery(found.results.length === 0 ? query : null);
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível buscar jogadores.'); }
    finally { setSearching(false); }
  }
  function focusTab(tab: FriendsTab) {
    const button = document.getElementById('friends-tab-' + tab);
    if (button?.getAttribute('aria-selected') === 'true') button.focus();
  }
  function retry(tab: FriendsTab) {
    focusTab(tab);
    void load(tab === 'invitations' ? 'invitations' : 'friends');
  }
  async function act(source: ListSource, key: string, operation: () => Promise<unknown>, message: string) {
    if (busy || loading[source] || loadErrors[source]) return;
    const fromPanel = document.activeElement?.closest('[role="tabpanel"]');
    setBusy(key); setError(null); setNotice(null);
    try {
      await operation();
      setNotice(message);
      if (fromPanel && (document.activeElement === document.body || fromPanel.contains(document.activeElement))) focusTab(activeTab);
      await load(source);
      if (key.startsWith('friend:')) setResults((current) => current.filter((profile) => profile.user_id !== key.slice(7)));
    }
    catch (reason) {
      await load(source, true);
      setError(reason instanceof Error ? reason.message : 'Não foi possível concluir a ação.');
    }
    finally { setBusy(null); }
  }
  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, tab: FriendsTab) {
    const index = friendsTabs.indexOf(tab);
    let nextTab: FriendsTab | undefined;
    if (event.key === 'ArrowRight') nextTab = friendsTabs[(index + 1) % friendsTabs.length];
    if (event.key === 'ArrowLeft') nextTab = friendsTabs[(index - 1 + friendsTabs.length) % friendsTabs.length];
    if (event.key === 'Home') nextTab = friendsTabs[0];
    if (event.key === 'End') nextTab = friendsTabs[friendsTabs.length - 1];
    if (!nextTab) return;
    event.preventDefault();
    setActiveTab(nextTab);
    document.getElementById(`friends-tab-${nextTab}`)?.focus();
  }

  const tabCounts: Record<FriendsTab, number> = {
    friends: friends.friends.length,
    requests: friends.incoming_requests.length + friends.outgoing_requests.length,
    invitations: invitations.owner_approvals.length + invitations.recipient_invitations.length,
  };

  return (
    <main className="friends-page">
      <AppHeader activeItem="Amigos" />
      <div className="friends-content">
        <header className="friends-heading">
          <div className="friends-heading-copy">
            <span className="friends-eyebrow">SOCIAL / BIFROST RPG</span>
            <h1>Boas histórias.<br /><span>Melhores companhias.</span></h1>
            <p>Sua próxima aventura começa com uma conexão. Reúna seus amigos e encontre quem vai jogar ao seu lado.</p>
          </div>
          <div className="friends-hero-art" aria-hidden="true">
            <svg viewBox="0 0 320 220" fill="none"><use href="/images/ui-icons.svg#social-hero" /></svg>
            <span>UMA PONTE ENTRE JOGADORES</span>
          </div>
        </header>

        {error && <p ref={alert} tabIndex={-1} role="alert" className="friends-alert">{error}</p>}
        {notice && <p role="status" className="friends-notice">{notice}</p>}

        <div className="friends-workspace">
          <aside className="friends-search-panel" aria-label="Encontrar jogadores">
            <div className="friends-search-copy">
              <span className="friends-search-icon"><SocialIcon kind="search" /></span>
              <span className="friends-eyebrow">NOVAS CONEXÕES</span>
              <h2 id="friends-search-title">Encontre jogadores</h2>
              <p>Já sabe quem está procurando? Encontre pelo nick e envie um pedido de amizade.</p>
            </div>
            <form className="friends-search" onSubmit={(event) => void search(event)}>
              <label htmlFor="friend-search">Buscar pelo nick</label>
              <div>
                <span aria-hidden="true">@</span>
                <input id="friend-search" value={query} onChange={(event) => { setQuery(event.target.value); setEmptySearchQuery(null); setResults([]); }} minLength={2} maxLength={20} pattern="[a-zA-Z0-9_]+" placeholder="nome_do_jogador" disabled={searching} required />
              </div>
              <button type="submit" disabled={searching}>{searching ? <BifrostLoading variant="inline" label="Buscando…" /> : 'Buscar jogador'}<SocialIcon kind="arrow" /></button>
            </form>
            {searching && <BifrostLoading variant="inline" label="Procurando jogadores…" />}
            {results.length > 0 && (
              <ul className="friends-list friends-search-results" aria-label="Resultados da busca">
                {results.map((profile) => {
                  const relationship = friendRequestState(profile.user_id, friends);
                  return (
                    <li key={profile.user_id}>
                      <ProfileLine profile={profile} />
                      {loading.friends || loadErrors.friends ? <span>Vínculo indisponível</span>
                        : relationship.state === 'friend' ? <button className="friends-secondary" disabled>Amigo</button>
                        : relationship.state === 'outgoing' ? <button className="friends-secondary" disabled>Pedido enviado</button>
                          : relationship.state === 'incoming' ? (
                            <div className="friends-actions">
                              <button disabled={Boolean(busy)} onClick={() => void act('friends', relationship.requestId, () => respondToFriendRequest(relationship.requestId, 'accept'), 'Pedido aceito.')}>Aceitar pedido</button>
                              <button className="friends-secondary" disabled={Boolean(busy)} onClick={() => void act('friends', relationship.requestId, () => respondToFriendRequest(relationship.requestId, 'decline'), 'Pedido recusado.')}>Recusar</button>
                            </div>
                          ) : <button disabled={Boolean(busy)} onClick={() => void act('friends', `friend:${profile.user_id}`, () => sendFriendRequest(profile.user_id), `Pedido enviado para @${profile.username}.`)}>Adicionar</button>}
                    </li>
                  );
                })}
              </ul>
            )}
            {emptySearchQuery !== null && <p className="friends-muted friends-search-empty" role="status">Nenhum jogador encontrado para @{emptySearchQuery}.</p>}
            <div className="friends-search-tip"><SocialIcon kind="friends" /><p>Ao adicionar alguém, vocês poderão se convidar para sistemas e chats.</p></div>
          </aside>

          <section className="friends-dashboard" aria-label="Sua rede social">
            <div className="friends-tabs" role="tablist" aria-label="Seções de amigos">
              {friendsTabs.map((tab) => {
                const source = tab === 'invitations' ? 'invitations' : 'friends';
                const label = tab === 'friends' ? 'Amigos' : tab === 'requests' ? 'Pedidos' : 'Convites';
                return (
                  <button
                    key={tab}
                    id={`friends-tab-${tab}`}
                    className={`friends-tab${activeTab === tab ? ' is-active' : ''}`}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab}
                    aria-controls={`friends-panel-${tab}`}
                    tabIndex={activeTab === tab ? 0 : -1}
                    onClick={() => setActiveTab(tab)}
                    onKeyDown={(event) => handleTabKeyDown(event, tab)}
                  >
                    <SocialIcon kind={tab} />
                    <span>{label}</span>
                    <span className="friends-tab-count" aria-label={loading[source] || loadErrors[source] ? 'Contagem indisponível' : `${tabCounts[tab]} ${tabCounts[tab] === 1 ? 'item' : 'itens'}`}>{loading[source] || loadErrors[source] ? '—' : tabCounts[tab]}</span>
                  </button>
                );
              })}
            </div>

            <section className="friends-panel friends-tab-panel" id="friends-panel-friends" role="tabpanel" tabIndex={0} aria-labelledby="friends-tab-friends" hidden={activeTab !== 'friends'}>
              <div className="friends-panel-heading"><div><span className="friends-eyebrow">SEU GRUPO DE AVENTURAS</span><h2>Meus amigos</h2><p>As pessoas que fazem parte da sua jornada.</p></div></div>
              {loadErrors.friends && <p role="alert" className="friends-section-error">{loadErrors.friends} <button type="button" className="button secondary" disabled={loading.friends || !!busy} onClick={() => retry('friends')}>Tentar novamente</button></p>}
              {loading.friends ? <BifrostLoading variant="panel" label="Carregando seus amigos…" />
                : loadErrors.friends ? null : friends.friends.length > 0 ? (
                  <ul className="friends-list friends-roster">
                    {friends.friends.map((friend) => (
                      <li key={friend.user_id}>
                        <ProfileLine profile={friend} />
                        <FriendActions username={friend.username} disabled={Boolean(busy)} onRemove={() => void act('friends', friend.user_id, () => removeMyFriend(friend.user_id), `@${friend.username} removido da sua lista.`)} />
                      </li>
                    ))}
                  </ul>
                ) : <EmptyState kind="friends" title="Sua lista começa aqui" message="Toda boa mesa começa com boas companhias. Busque um jogador pelo nick e faça sua primeira conexão." action={<button className="friends-empty-action" type="button" onClick={() => document.getElementById('friend-search')?.focus()}>Encontrar jogadores <SocialIcon kind="arrow" /></button>} />}
            </section>

            <section className="friends-panel friends-tab-panel" id="friends-panel-requests" role="tabpanel" tabIndex={0} aria-labelledby="friends-tab-requests" hidden={activeTab !== 'requests'}>
              <div className="friends-panel-heading"><div><span className="friends-eyebrow">NOVAS COMPANHIAS</span><h2>Pedidos de amizade</h2><p>Gerencie quem quer fazer parte da sua rede.</p></div></div>
              {loadErrors.friends && <p role="alert" className="friends-section-error">{loadErrors.friends} <button type="button" className="button secondary" disabled={loading.friends || !!busy} onClick={() => retry('requests')}>Tentar novamente</button></p>}
              {loading.friends ? <BifrostLoading variant="panel" label="Carregando pedidos…" />
                : loadErrors.friends ? null : tabCounts.requests > 0 ? (
                  <ul className="friends-list">
                    {friends.incoming_requests.map((item) => (
                      <li key={item.id}>
                        <div className="friends-request-profile"><span className="friends-request-direction">Recebido</span><ProfileLine profile={item} /></div>
                        <div className="friends-actions">
                          <button disabled={Boolean(busy)} onClick={() => void act('friends', item.id, () => respondToFriendRequest(item.id, 'accept'), 'Pedido aceito.')}>Aceitar</button>
                          <button className="friends-secondary" disabled={Boolean(busy)} onClick={() => void act('friends', item.id, () => respondToFriendRequest(item.id, 'decline'), 'Pedido recusado.')}>Recusar</button>
                        </div>
                      </li>
                    ))}
                    {friends.outgoing_requests.map((item) => (
                      <li key={item.id}>
                        <div className="friends-request-profile"><span className="friends-request-direction">Enviado</span><ProfileLine profile={item} /></div>
                        <button className="friends-secondary" disabled={Boolean(busy)} onClick={() => void act('friends', item.id, () => respondToFriendRequest(item.id, 'cancel'), 'Pedido cancelado.')}>Cancelar pedido</button>
                      </li>
                    ))}
                  </ul>
                ) : <EmptyState kind="requests" title="Tudo em dia por aqui" message="Seus pedidos recebidos e enviados aparecerão aqui. Uma nova companhia pode estar a um convite de distância." />}
            </section>

            <section className="friends-panel friends-tab-panel" id="friends-panel-invitations" role="tabpanel" tabIndex={0} aria-labelledby="friends-tab-invitations" hidden={activeTab !== 'invitations'}>
              <div className="friends-panel-heading"><div><span className="friends-eyebrow">PRÓXIMO CAPÍTULO</span><h2>Convites e aprovações</h2><p>Novas mesas e histórias esperando por você.</p></div></div>
              {loadErrors.invitations && <p role="alert" className="friends-section-error">{loadErrors.invitations} <button type="button" className="button secondary" disabled={loading.invitations || !!busy} onClick={() => retry('invitations')}>Tentar novamente</button></p>}
              {loading.invitations ? <BifrostLoading variant="panel" label="Carregando convites…" />
                : loadErrors.invitations ? null : tabCounts.invitations > 0 ? (
                  <div className="friends-invitation-groups">
                    <InvitationGroup title="Aprovações como dono" count={invitations.owner_approvals.length} empty="Nenhuma solicitação aguardando sua aprovação.">
                      <ul className="friends-list">
                        {invitations.owner_approvals.map((item) => (
                          <li key={item.id}>
                            <div className="friends-invitation-copy"><strong>@{item.username}</strong><span>{item.chat_name ? `Chat ${item.chat_name}` : item.system_name}</span></div>
                            <div className="friends-actions">
                              <button disabled={Boolean(busy)} onClick={() => void act('invitations', item.id, () => respondToSocialInvitation(item.id, 'approve'), 'Convite aprovado e enviado.')}>Aprovar</button>
                              <button className="friends-secondary" disabled={Boolean(busy)} onClick={() => void act('invitations', item.id, () => respondToSocialInvitation(item.id, 'decline'), 'Solicitação recusada.')}>Recusar</button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </InvitationGroup>
                    <InvitationGroup title="Convites para você" count={invitations.recipient_invitations.length} empty="Nenhum convite recebido.">
                      <ul className="friends-list">
                        {invitations.recipient_invitations.map((item) => (
                          <li key={item.id}>
                            <div className="friends-invitation-copy"><strong>@{item.username}</strong><span>{item.chat_name ? `Chat ${item.chat_name}` : item.system_name}</span></div>
                            <div className="friends-actions">
                              {item.status === 'accepted' && item.chat_id
                                ? <button onClick={() => router.push(`/systems/${encodeURIComponent(item.game_system_id)}/characters?invitationId=${encodeURIComponent(item.id)}&chatId=${encodeURIComponent(item.chat_id!)}`)}>Continuar no chat</button>
                                : <>
                                  <button disabled={Boolean(busy)} onClick={() => void act('invitations', item.id, () => respondToSocialInvitation(item.id, 'accept'), item.chat_id ? 'Convite aceito. Escolha ou crie um personagem para continuar no chat.' : 'Convite aceito. O sistema agora está na sua lista.')}>Aceitar</button>
                                  <button className="friends-secondary" disabled={Boolean(busy)} onClick={() => void act('invitations', item.id, () => respondToSocialInvitation(item.id, 'decline'), 'Convite recusado.')}>Recusar</button>
                                </>}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </InvitationGroup>
                  </div>
                ) : <EmptyState kind="invitations" title="A próxima aventura vem aí" message="Quando alguém convidar você para um sistema ou chat, seu convite estará aqui." />}
            </section>
          </section>
        </div>
        <div className="friends-footer"><span aria-hidden="true" />Uma ponte entre mestres, jogadores e histórias.<span aria-hidden="true" /></div>
      </div>
    </main>
  );
}

function EmptyState({ kind, title, message, action }: { kind: FriendsTab; title: string; message: string; action?: React.ReactNode }) {
  return <div className="friends-empty"><span className="friends-empty-icon"><SocialIcon kind={kind} /></span><h3>{title}</h3><p>{message}</p>{action}</div>;
}

function SocialIcon({ kind }: { kind: FriendsTab | 'search' | 'arrow' }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <use href={`/images/ui-icons.svg#social-${kind}`} />
  </svg>;
}

function InvitationGroup({ title, count, empty, children }: { title: string; count: number; empty: string; children: React.ReactNode }) {
  return <section className="friends-invitation-group"><div className="friends-subheading"><h3>{title}</h3><span>{count}</span></div>{count > 0 ? children : <p className="friends-muted">{empty}</p>}</section>;
}

function ProfileLine({ profile }: { profile: SocialProfile }) {
  return <Link className="friends-profile" href={`/players/${encodeURIComponent(profile.username)}`}>{profile.avatar_url ? <img src={profile.avatar_url} alt="" /> : <span className="friends-avatar">{profile.username.slice(0, 1).toUpperCase()}</span>}<div><strong>@{profile.username}</strong><span>{profile.display_name}</span></div></Link>;
}
