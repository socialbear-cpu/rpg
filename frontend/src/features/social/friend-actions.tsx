'use client';
import Link from 'next/link';
export function FriendActions({ username, disabled, onRemove }: { username: string; disabled: boolean; onRemove: () => void }) {
  const profile = `/players/${encodeURIComponent(username)}`;
  return <div className="friends-card-actions">
    <Link href={profile}>Ver perfil</Link>
    <Link href={`${profile}?compose=message`}>Mensagem</Link>
    <Link href={`${profile}?compose=invite`}>Convidar</Link>
    <details className="friends-card-menu">
      <summary aria-label={`Mais ações para @${username}`}>Mais ações</summary>
      <div><button type="button" className="friends-secondary" disabled={disabled} aria-label={`Remover @${username} dos amigos`} onClick={event => {
        const menu = event.currentTarget.closest('details');
        if (menu) { menu.open = false; menu.querySelector('summary')?.focus(); }
        onRemove();
      }}>Remover amizade</button></div>
    </details>
  </div>;
}
