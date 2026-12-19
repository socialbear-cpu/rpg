export type RoomEncounterCommand =
  | { action: 'start'; title: string }
  | { action: 'pause' | 'resume' | 'end'; encounter_id: string; expected_revision: number }
  | { action: 'add_participant' | 'remove_participant'; encounter_id: string; expected_revision: number; character_id: string };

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
    participants: { character_id: string; character_name: string; joined_at: string }[];
    history: {
      revision: number;
      action: RoomEncounterCommand['action'];
      recorded_at: string;
      character_name: string | null;
    }[];
  } | null;
};
