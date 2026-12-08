'use client';
import {useEffect,useState} from 'react';import {getStoreItemImage} from '../../api/store-administration';
export function StoreItemImage({systemId,itemId,path,url,alt='',className}:{systemId:string;itemId:string;path?:string|null;url?:string|null;alt?:string;className?:string}){
 const [signed,setSigned]=useState<string|null>(null);
 useEffect(()=>{let active=true;setSigned(null);if(!path)return;const refresh=()=>{void getStoreItemImage(systemId,itemId).then(result=>{if(active)setSigned(result.url);}).catch(()=>{if(active)setSigned(null);});};refresh();const timer=setInterval(refresh,50000);return()=>{active=false;clearInterval(timer);};},[systemId,itemId,path]);
 const source=path?signed:url?.startsWith('https://')?url:null;return source?<img src={source} alt={alt} className={className} loading="lazy"/>:null;
}
