import type { Profile, ProfilePatch, ProfilePatchInput } from '@rpg/contracts/profile';
import type { Profile as BackendProfile, ProfilePatch as BackendPatch } from '../src/modules/profile/profile.schema.js';

type Assert<T extends true> = T;
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type ProfileCompatibility = Assert<Equal<Profile, BackendProfile>>;
type PatchCompatibility = Assert<Equal<ProfilePatch, BackendPatch>>;
type NullableBio = Assert<null extends ProfilePatchInput['bio'] ? true : false>;
type OmittedName = Assert<undefined extends ProfilePatchInput['display_name'] ? true : false>;
type NonNullableName = Assert<Equal<Extract<ProfilePatchInput['display_name'], null>, never>>;
// @ts-expect-error The client cannot choose the profile owner in a patch.
type ForbiddenOwner = ProfilePatchInput['user_id'];
