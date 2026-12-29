'use client';
import {useCallback,useEffect,useRef,useState} from 'react';

export function useAdministrativeResource<T>(load:()=>Promise<T>,scope?:string){
 const [data,setData]=useState<T|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 const [busy,setBusy]=useState(false),[mutationError,setMutationError]=useState('');
 const currentScope=useRef(scope);currentScope.current=scope;
 const generation=useRef(0),pending=useRef(false),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++;};},[]);
 useEffect(()=>{let active=true;const request=++generation.current;setLoading(true);setError('');
  void Promise.resolve().then(load).then(value=>{if(active&&request===generation.current)setData(value);}).catch(reason=>{if(active&&request===generation.current)setError(reason instanceof Error?reason.message:'Não foi possível carregar os dados.');}).finally(()=>{if(active&&request===generation.current)setLoading(false);});
  return()=>{active=false;};
 },[load,revision]);
 const refresh=useCallback(()=>setRevision(value=>value+1),[]);
 async function mutate(operation:()=>Promise<unknown>){
  if(pending.current)return false;pending.current=true;setBusy(true);setMutationError('');const requestScope=currentScope.current;
  try{await operation();if(!mounted.current||requestScope!==currentScope.current)return false;refresh();return true;}
  catch(reason){if(mounted.current)setMutationError(reason instanceof Error?reason.message:'Não foi possível concluir a ação.');return false;}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 }
 return {data,loading,error,busy,mutationError,refresh,mutate,clearMutationError:()=>setMutationError('')};
}

export function useAdministrativeSearch(value:string){
 const [search,setSearch]=useState(value);
 useEffect(()=>{const timer=setTimeout(()=>setSearch(value),250);return()=>clearTimeout(timer);},[value]);
 return search;
}
