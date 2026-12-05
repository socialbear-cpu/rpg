import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createSocialGroup, getMyFriends, type SocialGroup, type SocialGroupMember } from '../../api';

interface GroupCreationOptions {
  accountId: string;
  open: boolean;
  panelActive: boolean;
  selectedKey: string;
  blocked: boolean;
  onCreated: (group: SocialGroup) => void;
  onError: (message: string) => void;
}

export function useGroupCreation({ accountId, open, panelActive, selectedKey, blocked, onCreated, onError }: GroupCreationOptions) {
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<SocialGroupMember[]>([]);
  const [friends, setFriends] = useState<SocialGroupMember[]>([]);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const mutation = useRef<symbol | null>(null);
  const previousAccount = useRef(accountId);

  useEffect(() => () => {
    if (mutation.current) { mutation.current = null; setBusy(false); }
  }, [open, panelActive, selectedKey, accountId]);

  useEffect(() => {
    if (previousAccount.current && previousAccount.current !== accountId) {
      setName(''); setPicked([]); setFriends([]); setError('');
    }
    previousAccount.current = accountId;
  }, [accountId]);

  useEffect(() => {
    if (!open) return;
    let active = true; setLoading(true); setError('');
    getMyFriends().then(value => {
      if (!active) return;
      setFriends(value.friends);
      setPicked(current => current.filter(member => value.friends.some(friend => friend.user_id === member.user_id)));
    }).catch(reason => {
      if (active) setError(reason instanceof Error ? reason.message : 'Não foi possível carregar seus amigos.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, reload, accountId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!panelActive || mutation.current || blocked || busy || loading || error || !name.trim()) return;
    const request = Symbol(); mutation.current = request;
    setBusy(true); onError('');
    try {
      const value = await createSocialGroup(name, picked.map(member => member.user_id));
      if (mutation.current !== request) return;
      setName(''); setPicked([]); onCreated(value.group);
    } catch (reason) {
      if (mutation.current === request) onError(reason instanceof Error ? reason.message : 'Não foi possível criar o grupo.');
    } finally {
      if (mutation.current === request) { mutation.current = null; setBusy(false); }
    }
  }

  return {
    name, setName, friends, selectedIds: picked.map(member => member.user_id), loading, error, busy, submit,
    toggleFriend: (friend: SocialGroupMember) => setPicked(current => current.some(member => member.user_id === friend.user_id)
      ? current.filter(member => member.user_id !== friend.user_id) : [...current, friend]),
    retry: () => setReload(value => value + 1),
  };
}
