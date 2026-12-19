export type EntityItemStack = { item_id: string; quantity: number };
export type EntityTemplateProfile = {
  attributes?: Record<string, string | number | string[]> | undefined;
  resources?: Record<string, number> | undefined;
  inventory?: EntityItemStack[] | undefined;
  abilities?: string[] | undefined;
  effects?: string[] | undefined;
  rewards?: { xp?: number | undefined; currency?: number | undefined; items?: EntityItemStack[] | undefined } | undefined;
};

export type EntityDirectoryEntry = {
  id: string;
  kind: 'npc' | 'creature';
  name: string;
  description: string;
  image_url: string | null;
  locality_id: string | null;
};

export type EntityTemplateInput = Omit<EntityDirectoryEntry, 'id'> & {
  visibility: 'master' | 'members';
  private_notes: string;
  profile: EntityTemplateProfile;
  archived: boolean;
};
export type EntityTemplate = EntityTemplateInput & { id: string; revision: number; sheet_publication_id: string };
export type EntityLibrary =
  | { can_manage: true; entries: EntityTemplate[]; localities: { id: string; name: string }[] }
  | { can_manage: false; entries: EntityDirectoryEntry[] };
