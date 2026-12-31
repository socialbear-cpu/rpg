import {describe,it,expect,vi,beforeEach} from 'vitest';
import {getSystemAudit} from '../src/api/system-audit';
import {getAdministrativeMembers,getAdministrativeLocation,saveAdministrativeLocation,reorderAdministrativeLocations,changeAdministrativeMemberStatus} from '../src/api/system-administration';
const calls=vi.hoisted(()=>({read:vi.fn(),write:vi.fn()}));
vi.mock('../src/api/client',async importOriginal=>({
  ...await importOriginal<typeof import('../src/api/client')>(),
  authenticatedRequest:calls.read,jsonRequest:calls.write,
}));
beforeEach(()=>vi.clearAllMocks());
describe('administrative client boundaries',()=>{
 it('omits cleared audit filters and preserves the system and page',async()=>{
  await getSystemAudit('system',{page:1,action:'',resource_id:undefined,resource_type:'system_template'});
  expect(calls.read).toHaveBeenCalledWith('/api/v1/owner/game-systems/system/settings/audit?page=1&resource_type=system_template');
 });
 it('encodes member search and pagination without undefined filters',async()=>{
  await getAdministrativeMembers('system',{query:'Lua & Sol',page:2,page_size:20,role:'mod'});
  expect(calls.read).toHaveBeenCalledWith('/api/v1/owner/game-systems/system/administration/members?query=Lua+%26+Sol&page=2&page_size=20&role=mod');
 });
 it('scopes detail and writes to the selected system and room',async()=>{
  await getAdministrativeLocation('a','room');
  expect(calls.read).toHaveBeenCalledWith('/api/v1/owner/game-systems/a/administration/locations/room');
  await reorderAdministrativeLocations('a',['room','second']);
  expect(calls.write).toHaveBeenCalledWith('/api/v1/owner/game-systems/a/administration/locations/order','PUT',{ids:['room','second']});
 });
 it('preserves creation versus edition and sends per-system suspension',async()=>{
  const input={name:'Bosque',description:null,kind:'locality' as const,featured:false,sort_order:0,is_visible:true,image_path:null,max_players:null,roles:[],users:[]};
  await saveAdministrativeLocation('a',null,input);expect(calls.write).toHaveBeenCalledWith('/api/v1/owner/game-systems/a/administration/locations','POST',input);
  await saveAdministrativeLocation('a','r',input);expect(calls.write).toHaveBeenCalledWith('/api/v1/owner/game-systems/a/administration/locations/r','PUT',input);
  await changeAdministrativeMemberStatus('a','u','suspended');expect(calls.write).toHaveBeenCalledWith('/api/v1/owner/game-systems/a/administration/members/u/status','PUT',{status:'suspended'});
 });
});
