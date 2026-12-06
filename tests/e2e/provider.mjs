import { createServer } from 'node:http';
import { dashboardSystems, dashboardMemberships, dashboardThemes } from './dashboard-data.mjs';
import{build}from'esbuild';import{fileURLToPath}from'node:url';import{characterSheetDefinitionSchema}from'@rpg/contracts/game-systems';
let definition={version:1,layout_mode:'single_page',steps:[{key:'identity',label:'Identidade',position:0,components:[{key:'history',type:'long_text',label:'História',required:false,position:0,width:'full',show_on_card:false}]}]};
const bundle=await build({entryPoints:[fileURLToPath(new URL('./editor.tsx',import.meta.url))],bundle:true,platform:'browser',jsx:'automatic',write:false,outfile:'quality-editor.js',define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'quality-editor',setup(b){b.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'qa'}));b.onResolve({filter:/^\.\.\/\.\.\/api$/},()=>({path:'api',namespace:'qa'}));b.onLoad({filter:/.*/,namespace:'qa'},args=>({contents:args.path==='navigation'?"export const usePathname=()=>'/editor'":`export async function getCharacterSheet(){return(await fetch('/__qa/sheet')).json()}export async function updateGameSystemCharacterSheet(id,definition){const response=await fetch('/__qa/sheet',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(definition)});if(!response.ok)throw new Error('Invalid sheet');return response.json()}`}))}}]});
const assets=new Map(bundle.outputFiles.map(f=>[f.path.endsWith('.css')?'/quality-editor.css':'/quality-editor.js',f.contents]));
// Disposable local provider. Real application Auth/session/API code calls this server.
const id='d1000000-0000-4000-8000-000000000001';
const user={id,aud:'authenticated',role:'authenticated',email:'qa@example.invalid',app_metadata:{provider:'email',providers:['email']},user_metadata:{display_name:'QA Player'},created_at:'2026-12-05T00:00:00Z',factors:[]};
const profile={user_id:id,username:'qa_player',username_change_used:false,display_name:'QA Player',avatar_url:null,banner_url:null,bio:null,status:null,interests:[],phone:null};
const token=['eyJhbGciOiJIUzI1NiJ9',Buffer.from(JSON.stringify({sub:id,exp:Math.floor(Date.now()/1000)+3600,aal:'aal1',role:'authenticated'})).toString('base64url'),'synthetic-signature'].join('.');
const session={access_token:token,refresh_token:'synthetic-refresh',expires_in:3600,token_type:'bearer',user};
const server=createServer(async(req,res)=>{
 res.setHeader('Access-Control-Allow-Origin','http://localhost:41900');res.setHeader('Access-Control-Allow-Headers','*');res.setHeader('Access-Control-Allow-Methods','GET,POST,PUT,PATCH,DELETE,OPTIONS');res.setHeader('Content-Type','application/json');
 if(req.method==='OPTIONS'){res.writeHead(204);res.end();return}
 const url=new URL(req.url,'http://127.0.0.1:41901');let input='';for await(const chunk of req)input+=chunk;
 if(url.pathname==='/editor'){res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'");res.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/quality-editor.css"><body><div id="root"></div><script src="/quality-editor.js"></script></body></html>');return}
 if(assets.has(url.pathname)){res.setHeader('Content-Type',url.pathname.endsWith('.css')?'text/css':'text/javascript');res.end(assets.get(url.pathname));return}
 if(url.pathname==='/__qa/sheet'){if(req.method==='POST'){const result=characterSheetDefinitionSchema.safeParse(JSON.parse(input));if(!result.success){res.writeHead(400);res.end('{}');return}definition=result.data}res.end(JSON.stringify({definition}));return}
 if(url.pathname==='/health'){res.end('{}');return}
 if(url.pathname==='/auth/v1/token'){const body=JSON.parse(input||'{}');if(url.searchParams.get('grant_type')==='password'&&(body.email!=='qa@example.invalid'||body.password!=='Synthetic-test-2026!')){res.writeHead(400);res.end(JSON.stringify({error:'invalid_grant',error_description:'Invalid credentials'}));return}res.end(JSON.stringify(session));return}
 if(url.pathname==='/auth/v1/user'){if(!req.headers.authorization?.startsWith('Bearer ')){res.writeHead(401);res.end('{}');return}res.end(JSON.stringify(user));return}
 if(url.pathname==='/auth/v1/logout'){res.writeHead(204);res.end();return}
 const rpc=url.pathname.split('/rpc/')[1];const replies={get_my_security_status:{is_active:true,mfa_required:false,aal:'aal1'},get_service_readiness:true,get_my_profile:profile,get_my_system_memberships:dashboardMemberships,list_direct_conversations:{conversations:[]},list_my_friendships:{status:'ok',friends:[],incoming_requests:[],outgoing_requests:[]},list_my_social_invitations:{status:'ok',owner_approvals:[],recipient_invitations:[]},social_groups_action:{status:'ok',groups:[]},get_social_profile:{status:'ok',profile,systems:[]},list_profile_comments:{comments:[]},get_my_notifications:{notifications:[],unread_count:0}};
 if(rpc&&Object.hasOwn(replies,rpc)){res.end(JSON.stringify(replies[rpc]));return}
 if(url.pathname==='/storage/v1/object/public/game-system-covers/synthetic/cover.svg'){res.setHeader('Content-Type','image/svg+xml');res.end('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="300"><rect width="800" height="300" fill="#292039"/><circle cx="400" cy="150" r="100" fill="#78688f"/></svg>');return}
 if(url.pathname==='/rest/v1/game_systems'){const items=dashboardSystems.filter(system=>system.is_active===(url.searchParams.get('is_active')!=='eq.false'));res.end(JSON.stringify(items));return}
 if(url.pathname==='/rest/v1/game_system_tag_catalog'){res.end(JSON.stringify(dashboardThemes));return}
 if(['/rest/v1/game_system_memberships','/rest/v1/characters'].includes(url.pathname)){res.end('[]');return}
 if(url.pathname==='/rest/v1/user_profiles'){res.end(JSON.stringify(profile));return}
 if(url.pathname==='/rest/v1/notifications'){res.setHeader('Content-Range','*/0');res.end('[]');return}
 res.writeHead(404);res.end(JSON.stringify({error:'Unhandled synthetic provider route',path:url.pathname}));
});
server.listen(41901,'127.0.0.1',()=>console.log('Synthetic provider listening on loopback'));
process.on('SIGINT',()=>server.close());process.on('SIGTERM',()=>server.close());
