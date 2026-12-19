import type { EntityTemplateProfile } from './entity-library.js';

export type RoomEncounterCommand =
  | { action: 'start'; title: string }
  | { action: 'pause' | 'resume' | 'end'; encounter_id: string; expected_revision: number }
  | { action: 'add_participant' | 'remove_participant'; encounter_id: string; expected_revision: number; character_id: string }
  | { action: 'configure_combat'; encounter_id: string; expected_revision: number; mode: 'free' | 'rounds' | 'turns'; initiative: 'none' | 'fixed' | 'variable' }
  | { action: 'set_initiative'; encounter_id: string; expected_revision: number; character_id: string; score: number | null }
  | { action: 'move_participant'; encounter_id: string; expected_revision: number; character_id: string; direction: 'up' | 'down' }
  | { action: 'advance_combat'; encounter_id: string; expected_revision: number; request_id: string }
  | { action: 'spawn_entities'; encounter_id: string; expected_revision: number; template_id: string; count: number }
  | { action: 'duplicate_entity' | 'archive_entity'; encounter_id: string; expected_revision: number; entity_id: string }
  | { action: 'update_entity'; encounter_id: string; expected_revision: number; entity_id: string; name: string; profile: EntityTemplateProfile; initiative: number | null };

export type EncounterEntity = {
  id: string;
  kind: 'npc' | 'creature';
  name: string;
  description: string;
  image_url: string | null;
};
export type ManagedEncounterEntity = EncounterEntity & {
  template_id: string;
  template_revision: number;
  sheet_publication_id: string;
  private_notes: string;
  visibility: 'master' | 'members';
  profile: EntityTemplateProfile;
  state: { attributes: Record<string, unknown>; resources: Record<string, { current: number; maximum: number }> };
  initiative: number | null;
  archived: boolean;
};

export type RoomEncounterState = {
  can_manage: boolean;
  room_open: boolean;
  candidates: { character_id: string; character_name: string }[];
  entity_models?: Pick<EncounterEntity, 'id' | 'name' | 'kind'>[] | undefined;
  encounter: {
    id: string;
    title: string;
    status: 'active' | 'paused' | 'ended';
    revision: number;
    started_at: string;
    ended_at: string | null;
    active_entity?: string | null | undefined;
    entities?: (EncounterEntity | ManagedEncounterEntity)[] | undefined;
    combat?: {
      mode: 'free' | 'rounds' | 'turns';
      initiative: 'none' | 'fixed' | 'variable';
      round: number;
      turn: number;
      active_character_id: string | null;
    } | undefined;
    participants: { character_id: string; character_name: string; joined_at: string; initiative?: number | null | undefined }[];
    history: {
      revision: number;
      action: RoomEncounterCommand['action'];
      recorded_at: string;
      character_name: string | null;
      round?: number | null | undefined;
      turn?: number | null | undefined;
    }[];
  } | null;
};
