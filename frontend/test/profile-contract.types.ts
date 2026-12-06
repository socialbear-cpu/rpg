import type { Profile, ProfilePatchInput } from '@rpg/contracts/profile';
import type { getMyProfile, updateMyProfile, Profile as PublicProfile, ProfilePatch as PublicPatch } from '../src/api';

type Assert<T extends true> = T;
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type ProfileCompatibility = Assert<Equal<Profile, PublicProfile>>;
type PatchCompatibility = Assert<Equal<ProfilePatchInput, PublicPatch>>;
type RequestCompatibility = Assert<Equal<Parameters<typeof updateMyProfile>[0], ProfilePatchInput>>;
type ResponseCompatibility = Assert<Equal<Awaited<ReturnType<typeof getMyProfile>>, Profile>>;
type NullableBanner = Assert<null extends ProfilePatchInput['banner_url'] ? true : false>;
// @ts-expect-error The client cannot grant a role in a profile patch.
type ForbiddenRole = ProfilePatchInput['role'];
