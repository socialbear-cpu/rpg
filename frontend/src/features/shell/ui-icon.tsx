const paths = {
  plus: 'M12 5v14 M5 12h14',
  bridge: 'm3 13 9-9 9 9 M3 20l9-9 9 9',
  back: 'M19 12H5 M12 5l-7 7 7 7',
  send: 'M12 20V4 M5 11l7-7 7 7',
  filter: 'M4 6h16 M7 12h10 M10 18h4',
  tag: 'M3 3h7l11 11-7 7L3 10V3Z M7 7h.01',
  lock: 'M5 10h14v11H5Z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',
  unlock: 'M5 10h14v11H5Z M8 10V6a4 4 0 0 1 8 0 M12 14v3',
  close: 'm6 6 12 12 M6 18 18 6',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1Z',
  sheet: 'M7 3h7l4 4v14H5V3h2 M14 3v5h4 M8 12h7 M8 16h7',
  inventory: 'M4 8h16v13H4Z M3 3h18v5H3Z M9 12h6',
  message: 'M21 11a8 8 0 0 1-8 8H7l-4 3V11a9 9 0 0 1 18 0Z M7 9h10 M7 13h7',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M17 4a4 4 0 0 1 0 7 M22 21v-2a4 4 0 0 0-3-3.9',
  text: 'M4 4h16v16H4Z M7 8h10 M7 12h10 M7 16h6',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2',
  microphone: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0Z M5 10v1a7 7 0 0 0 14 0v-1 M12 18v4 M8 22h8',
  package: 'm12 2 9 5v10l-9 5-9-5V7Z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5',
  gift: 'M3 8h18v4H3Z M5 12v9h14v-9 M12 8v13 M12 8H7.5A2.5 2.5 0 1 1 10 5.5L12 8Z M12 8h4.5A2.5 2.5 0 1 0 14 5.5L12 8Z',
  search: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6',
  expand: 'M8 3H3v5 M16 3h5v5 M3 16v5h5 M21 16v5h-5',
  next: 'M5 12h14 M12 5l7 7-7 7',
  location: 'M12 22s8-8 8-14a8 8 0 0 0-16 0c0 6 8 14 8 14 M12 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  swords: 'm3 3 12 12 M3 3l1 5 4-4-5-1 M14 17l3-3 M16 16l5 5 M21 3 9 15 M21 3l-1 5-4-4 5-1 M10 17l-3-3 M8 16l-5 5',
};

export function UiIcon({ name }: { name: keyof typeof paths }) {
  return <svg className="ui-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={paths[name]} /></svg>;
}
