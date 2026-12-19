export type LocalityEntryStatus = 'ok' | 'not_found' | 'forbidden' | 'level_required' | 'route_required';

export interface LocalityNavigationInput {
  parent_id: string | null;
  secret: boolean;
  minimum_level: number | null;
  entry_mode: 'free' | 'connected';
  map_x: number | null;
  map_y: number | null;
  connections: string[];
  expected_revision: number;
}

export interface LocalityMapRoom {
  id: string;
  name: string;
  parent_id: string | null;
  secret: boolean | null;
  minimum_level: number | null;
  entry_mode: 'free' | 'connected';
  entry_status: LocalityEntryStatus | null;
  map_x: number | null;
  map_y: number | null;
  connections: string[];
  revision: number;
  archived: boolean;
}

export interface LocalityMapPage {
  status: 'ok';
  rooms: LocalityMapRoom[];
  current_room_id: string | null;
}

export interface LocalityNavigationSaved {
  status: 'ok';
  id: string;
  revision: number;
}

export interface LocalityMoveResult {
  status: 'ok';
  room_id: string;
}

export interface LocalityContentEntry {
  id: string;
  name: string;
}

export interface LocalityCampaignContent {
  status: 'ok';
  npcs: LocalityContentEntry[];
  shops: LocalityContentEntry[];
  encounters: LocalityContentEntry[];
  missions: LocalityContentEntry[];
  sessions: LocalityContentEntry[];
}
