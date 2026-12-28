import type { ChatFeed } from '@rpg/contracts/http/chats';

type Props = {directory?: Omit<ChatFeed,'messages'>};
const roleLabel = (role:string) => role === 'owner' ? 'Mestre' : role === 'mod' ? 'Moderador' : 'Jogador';

export function ParticipantList({directory}: Props) {
  if (!directory?.participants?.length) return null;
  return <ul aria-label="Participantes" className="chat-people">{directory.participants.map(p =>
    <li key={p.id}><b aria-hidden="true">{Array.from(p.name)[0]?.toUpperCase()}</b>{p.name} · {roleLabel(p.role)}{p.online && ' · Online'}</li>)}</ul>;
}

export function chatOptions({directory, value, characterId}: Props & {value:string; characterId:string}) {
  const token = value.toLowerCase();
  if (/^\/[\w-]*$/.test(token)) return (directory?.commands ?? [])
    .filter(c => c.name.startsWith(token))
    .map(c => ({label:c.name, value:c.name + (c.effect === 'duel' ? ' @' : ' ')}));
  const index = value.lastIndexOf('@');
  if (index < 0 || (index && !/\s/.test(value[index-1]))) return [];
  return (directory?.participants ?? [])
    .filter(p => p.id !== characterId && p.name.toLowerCase().startsWith(token.slice(index+1)))
    .map(p => ({label:'@'+p.name, value:value.slice(0,index)+'@'+p.name+' '}));
}

export function ChatSuggestions(props:Props & {value:string;characterId:string;onChange:(content:string)=>void}) {
  const options = chatOptions(props).slice(0,8);
  if (!options.length) return null;
  return <div className="chat-people" role="group" aria-label="Sugestões de chat">
    {options.map((option,index) => <button type="button" className="button secondary" key={index}
      onClick={event => {
        props.onChange(option.value);
        event.currentTarget.parentElement?.nextElementSibling?.querySelector('textarea')?.focus();
      }}>{option.label}</button>)}
  </div>;
}
