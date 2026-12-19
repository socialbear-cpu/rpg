export type RoomEncounterCommand =
  | { action: 'start'; title: string }
  | { action: 'pause' | 'resume' | 'end'; encounter_id: string; expected_revision: number }
  | { action: 'add_participant' | 'remove_participant'; encounter_id: string; expected_revision: number; character_id: string }
  | { action: 'configure_combat'; encounter_id: string; expected_revision: number; mode: 'free' | 'rounds' | 'turns'; initiative: 'none' | 'fixed' | 'variable' }
  | { action: 'set_initiative'; encounter_id: string; expected_revision: number; character_id: string; score: number | null }
  | { action: 'move_participant'; encounter_id: string; expected_revision: number; character_id: string; direction: 'up' | 'down' }
  | { action: 'advance_combat'; encounter_id: string; expected_revision: number; request_id: string };

export type RoomEncounterState = {
  can_manage: boolean;
  room_open: boolean;
  candidates: { character_id: string; character_name: string }[];
  encounter: {
    id: string;
    title: string;
    status: 'active' | 'paused' | 'ended';
    revision: number;
    started_at: string;
    ended_at: string | null;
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
