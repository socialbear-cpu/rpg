'use client';
import {useState} from 'react';import {StoreCatalog} from './store-catalog';import {StoreOffers,StoreEconomy} from './store-economy';import {useManagementDrafts} from '../system-management/management-drafts-provider';
export function StoreManagement({systemId}:{systemId:string}){
 const [area,setArea]=useState<'catalog'|'offers'|'economy'>('catalog'),drafts=useManagementDrafts();return <div className="admin-form"><nav className="admin-toolbar" aria-label="Áreas da loja">{([['catalog','Catálogo'],['offers','Ofertas'],['economy','Economia']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={area===id} onClick={()=>{if(area===id)return;if(drafts)drafts.requestNavigation(()=>setArea(id));else setArea(id);}}>{label}</button>)}</nav><div key={systemId+'-'+area}>{area==='catalog'?<StoreCatalog systemId={systemId}/>:area==='offers'?<StoreOffers systemId={systemId}/>:<StoreEconomy systemId={systemId}/>}</div></div>;
}
