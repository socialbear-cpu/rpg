type UiIconName =
  | 'rune-sheet' | 'rune-chat' | 'rune-invite'
  | 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd100'
  | 'plus' | 'bridge' | 'back' | 'send' | 'filter' | 'tag'
  | 'lock' | 'unlock' | 'close' | 'settings' | 'sheet' | 'inventory'
  | 'message' | 'users' | 'text' | 'clock' | 'microphone' | 'package'
  | 'gift' | 'search' | 'expand' | 'next' | 'location' | 'swords' | 'refresh';

export function UiIcon({ name }: { name: UiIconName }) {
  return <svg className="ui-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><use href={`/images/ui-icons.svg#${name}`} /></svg>;
}
