import {describe,it,expect} from 'vitest';
import {calculateProgression} from '@rpg/contracts/progression-model';
import {progressionRuleSchema} from '@rpg/contracts/progression';
describe('versioned progression calculations',()=>{
 it('keeps a legacy character on its rule after a different rule is published',()=>{
  const legacy={mode:'linear' as const,cost:100},published={mode:'progressive' as const,base:200,increment:50};
  expect(calculateProgression(legacy,250)).toEqual({level:3,xp_in_level:50,xp_to_next_level:50});
  expect(calculateProgression(published,250)).toEqual({level:2,xp_in_level:50,xp_to_next_level:200});
  expect(calculateProgression(legacy,250).level).toBe(3);
 });
 it('handles exact boundaries and continues custom curves with the last interval',()=>{
  const rule={mode:'custom' as const,thresholds:[0,100,300]};
  expect(calculateProgression(rule,0)).toEqual({level:1,xp_in_level:0,xp_to_next_level:100});
  expect(calculateProgression(rule,300)).toEqual({level:3,xp_in_level:0,xp_to_next_level:200});
  expect(calculateProgression(rule,550)).toEqual({level:4,xp_in_level:50,xp_to_next_level:150});
 });
 it('matches progressive integer costs without iterating every level',()=>{
  expect(calculateProgression({mode:'progressive',base:100,increment:50},450)).toEqual({level:4,xp_in_level:0,xp_to_next_level:250});
  expect(calculateProgression({mode:'linear',cost:1},1_000_000_000).level).toBe(1_000_000_001);
 });
 it('caps levels at the configured maximum or the last custom threshold',()=>{
  expect(calculateProgression({mode:'linear',cost:100,max_level:2},350))
   .toEqual({level:2,xp_in_level:250,xp_to_next_level:0});
  expect(calculateProgression({mode:'custom',thresholds:[0,50,90],extrapolate:false},350))
   .toEqual({level:3,xp_in_level:260,xp_to_next_level:0});
  expect(calculateProgression({mode:'custom',thresholds:[0,50,90],max_level:1},90).level).toBe(1);
 });
 it.each([{mode:'linear',cost:0},{mode:'progressive',base:1,increment:-1},{mode:'custom',thresholds:[1,10]},{mode:'custom',thresholds:[0,10,10]},{mode:'custom',thresholds:[0]},{mode:'linear',cost:1,code:'eval'}])('rejects invalid rule %j',rule=>expect(progressionRuleSchema.safeParse(rule).success).toBe(false));
 it('rejects unsafe XP and accepts the bounded contract',()=>{
  expect(()=>calculateProgression({mode:'linear',cost:100},-1)).toThrow();
  expect(()=>calculateProgression({mode:'linear',cost:100},Number.MAX_SAFE_INTEGER+1)).toThrow();
  expect(progressionRuleSchema.safeParse({mode:'custom',thresholds:[0,50,80]}).success).toBe(true);
 });
});
