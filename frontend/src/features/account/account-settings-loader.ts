import { getMyAccountSettings, getMyProfile } from '../../api';

export async function loadAccountSettings() {
  const account = await getMyAccountSettings();
  // Inactive sessions may load recovery state, never the protected profile.
  const profile = account.is_active ? await getMyProfile() : null;
  return { account, profile };
}
