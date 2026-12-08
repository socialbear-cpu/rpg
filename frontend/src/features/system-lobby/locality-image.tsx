'use client';
import {useEffect,useState} from 'react';
import {getLocalityImageUrl} from '../../api/system-administration';

export function LocalityImage({systemId,roomId,alt,className}:{systemId:string;roomId:string;alt:string;className?:string}){
 const [url,setUrl]=useState<string|null>(null);
 useEffect(()=>{let active=true;setUrl(null);const refresh=()=>{void getLocalityImageUrl(systemId,roomId).then(result=>{if(active)setUrl(result.url);}).catch(()=>{if(active)setUrl(null);});};refresh();const timer=setInterval(refresh,50000);return()=>{active=false;clearInterval(timer);};},[systemId,roomId]);
 return url?<img src={url} alt={alt} className={className} loading="lazy"/>:null;
}
