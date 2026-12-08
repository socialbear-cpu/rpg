'use client';
import{useSystemModule}from'../system-management/system-modules-context';
import './community-launcher.css';
import{lazy,Suspense,useState}from'react';import{Modal}from'../shell/modal';import{BifrostLoading}from'../loading/bifrost-loading';import{ManagementDraftsProvider,useManagementDrafts}from'../system-management/management-drafts-provider';
const CommunitySection=lazy(()=>import('./community-section').then(m=>({default:m.CommunitySection})));
function ActiveCommunityLauncher({systemId,onOpenLocality}:{systemId:string;onOpenLocality?:(id:string)=>void}){const[open,setOpen]=useState(false);return <><button className="button secondary community-launcher" type="button" onClick={()=>setOpen(true)}>Comunidade da campanha</button>{open&&<ManagementDraftsProvider><CommunityDialog systemId={systemId} onClose={()=>setOpen(false)} onOpenLocality={onOpenLocality}/></ManagementDraftsProvider>}</>;}
function CommunityDialog({systemId,onOpenLocality,onClose}:{systemId:string;onOpenLocality?:(id:string)=>void;onClose:()=>void}){const drafts=useManagementDrafts();return <Modal open title="Comunidade da campanha" onClose={()=>drafts?.requestNavigation(onClose)}><Suspense fallback={<BifrostLoading variant="panel" label="Abrindo comunidade…"/>}><CommunitySection key={systemId} systemId={systemId} onOpenLocality={id=>drafts?.requestNavigation(()=>{onClose();onOpenLocality?.(id);})}/></Suspense></Modal>;}

export function CommunityLauncher(props:Parameters<typeof ActiveCommunityLauncher>[0]){const enabled=useSystemModule('community');return enabled?<ActiveCommunityLauncher {...props}/>:null;}
