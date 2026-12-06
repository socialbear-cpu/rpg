import type { Profile } from './profile.js';
export interface MyAccountSettings {
  user_id: string;
  email: string | null;
  is_active: boolean;
  profile: Pick<Profile, 'username' | 'display_name' | 'phone'>;
  owned_systems: {
    id: string;
    name: string;
    pending_transfer_id: string | null;
    pending_target_user_id: string | null;
    pending_target_display_name: string | null;
    candidates: { user_id: string; display_name: string }[];
  }[];
  incoming_transfers: {
    id: string;
    system_id: string;
    system_name: string;
    from_display_name: string;
  }[];
}
