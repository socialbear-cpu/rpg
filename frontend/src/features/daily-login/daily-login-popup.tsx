'use client';
import{useSystemModule}from'../system-management/system-modules-context';

import { BifrostLoading, useBifrostScreenLoading } from '../loading/bifrost-loading';

import { useEffect, useRef, useState } from 'react';
import { claimDailyLoginReward, getDailyLoginSystem, takeDailyLoginPopup, type DailyLoginSystemView } from '../../api';
import { DailyLoginCard } from './daily-login-card';
import { formatDailyLoginClaimSuccess } from './daily-login-messages';
import { closeOnBackdrop, trapDialogFocus } from '../shell/modal';
import { UiIcon } from '../shell/ui-icon';
import './daily-login-popup.css';

function ActiveDailyLoginPopup({ systemId, onClaimed }: { systemId: string; onClaimed?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const openedManually = useRef(false);
  const [systems, setSystems] = useState<DailyLoginSystemView[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const screenLoading = useBifrostScreenLoading();

  useEffect(() => {
    if (screenLoading) return;
    let active = true;
    // Defer to avoid consuming the daily display during Strict Mode's trial mount.
    const timer = window.setTimeout(() => {
      if (openedManually.current) return;
      void takeDailyLoginPopup(systemId).then((result) => {
        if (!active || openedManually.current || !result.show) return;
        setSystems(result.systems);
        if (dialog.current && !dialog.current.open) dialog.current.showModal();
      }).catch(() => {
        // A failed check must not prevent entry into the dashboard.
      });
    }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [systemId, screenLoading]);

  async function openRewards() {
    openedManually.current = true;
    setLoading(true);
    setMessage(null);
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
    try {
      setSystems([await getDailyLoginSystem(systemId)]);
      setError(false);
    } catch {
      setSystems([]);
      setError(true);
      setMessage('Não foi possível carregar a recompensa diária. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  async function claim(systemId: string, characterId: string) {
    if (busy) return;
    setBusy(systemId);
    setMessage(null);
    try {
      const result = await claimDailyLoginReward(systemId, characterId);
      setError(false);
      setMessage(formatDailyLoginClaimSuccess(result));
      setSystems((current) => current.map((entry) => {
        if (entry.system.id !== systemId) return entry;
        const claimed = [...(entry.today?.claimed_character_ids ?? []), characterId];
        return { ...entry, today: { ...entry.today, claimed_character_ids: claimed,
          status: entry.characters.some((candidate) => !claimed.includes(candidate.id)) ? 'available' : 'already_claimed' } };
      }));
      onClaimed?.();
    } catch (cause) {
      setError(true);
      setMessage(cause instanceof Error ? cause.message : 'Não foi possível resgatar.');
      // A claim made on another device should also update this dialog.
      try {
        const updated = await getDailyLoginSystem(systemId);
        setSystems((current) => current.map((entry) => entry.system.id === systemId ? updated : entry));
      } catch { /* Keep the original claim error visible. */ }
    } finally { setBusy(null); }
  }

  return <><button className="daily-reward-trigger" type="button" aria-label="Recompensa diária" title="Recompensa diária" aria-haspopup="dialog" aria-busy={loading || undefined} disabled={loading} onClick={() => { void openRewards(); }}>{loading ? <BifrostLoading variant="inline" label="Carregando recompensa…" /> : <UiIcon name="gift" />}</button>
  <dialog ref={dialog} className="daily-login-popup" aria-label="Recompensa de login diário" aria-busy={Boolean(busy || loading) || undefined} onKeyDown={trapDialogFocus} onClick={(event) => closeOnBackdrop(event, Boolean(busy))} onCancel={(event) => { if (busy) event.preventDefault(); }}>
    <button className="daily-popup-close" type="button" disabled={Boolean(busy)} onClick={() => dialog.current?.close()} aria-label="Fechar login diário">×</button>
    <DailyLoginCard systems={systems} loading={loading} claimingSystemId={busy}
      message={message} messageIsError={error} onClaim={(systemId, characterId) => { void claim(systemId, characterId); }} />
  </dialog></>;
}

export function DailyLoginPopup(props: Parameters<typeof ActiveDailyLoginPopup>[0]) {
  const enabled = useSystemModule('daily_rewards');
  return enabled ? <ActiveDailyLoginPopup key={props.systemId} {...props} /> : null;
}
