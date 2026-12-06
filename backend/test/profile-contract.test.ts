import { describe, expect, it } from 'vitest';
import { profilePatchSchema } from '../src/modules/profile/profile.schema.js';
import { invalidPatches } from './fixtures/profile.js';

describe('shared profile contract', () => {
  it('validates profile payloads through the public package entry', async () => {
    const entry = '@rpg/contracts/profile';
    const contract = await import(entry);
    expect(contract.profilePatchSchema).toBe(profilePatchSchema);
    expect(contract.profilePatchSchema.parse({ display_name: '  Jogador  ', status: '  Em jogo  ', interests: ['  RPG  '] }))
      .toEqual({ display_name: 'Jogador', status: 'Em jogo', interests: ['RPG'] });
    expect(contract.profilePatchSchema.parse({ username: '  PLAYER_1  ' })).toEqual({ username: 'player_1' });
    expect(contract.profilePatchSchema.parse({ bio: null, phone: null, banner_url: null, avatar_url: null }))
      .toEqual({ bio: null, phone: null, banner_url: null, avatar_url: null });
    for (const payload of invalidPatches) expect(contract.profilePatchSchema.safeParse(payload).success).toBe(false);
  });
});
