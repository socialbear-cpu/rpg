'use client';
import { ItemEquipmentConfigurationEditor } from './item-equipment-configuration';
import { ItemRulesEditor } from './item-rules-editor';
import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {getCatalogItem,saveCatalogItem,uploadStoreImage,deleteStoreImage,storeImageFileError,type StoreCatalogItem,type StoreCatalogInput,type StoreTaxonomy} from '../../api/store-administration';
import {Modal} from '../shell/modal';import {ManagementState} from '../system-management/management-state';import {useAdministrativeResource} from '../system-management/use-administrative-resource';import {useManagementDraft,useManagementDrafts} from '../system-management/management-drafts-provider';import {StoreItemImage} from './store-item-image';
export function catalogInput(item:StoreCatalogItem):StoreCatalogInput{return{name:item.name,description:item.description,item_type:item.item_type as StoreCatalogInput['item_type'],image_url:item.image_url,image_path:item.image_path,category_id:item.category_id,rarity_id:item.rarity_id,expected_revision:item.revision,equipment:item.equipment,item_rules:item.item_rules};}
const blank:StoreCatalogInput={name:'',description:null,item_type:'misc',image_url:null,image_path:null,category_id:null,rarity_id:null,expected_revision:1};
export function StoreItemEditor({systemId,itemId,taxonomy,onSaved,onClose}:{systemId:string;itemId:string|null;taxonomy:StoreTaxonomy[];onSaved:()=>void;onClose:()=>void}){
 const load=useCallback(()=>itemId?getCatalogItem(systemId,itemId):Promise.resolve(null),[systemId,itemId]),resource=useAdministrativeResource(load,systemId);
 return resource.loading||resource.error?<Modal open title="Carregar item" onClose={onClose}><ManagementState loading={resource.loading} error={resource.error} onRetry={resource.refresh}/></Modal>:<ItemForm systemId={systemId} initial={resource.data} taxonomy={taxonomy} onSaved={onSaved} onClose={onClose}/>;
}
function ItemForm({systemId,initial,taxonomy,onSaved,onClose}:{systemId:string;initial:StoreCatalogItem|null;taxonomy:StoreTaxonomy[];onSaved:()=>void;onClose:()=>void}){
 const initialInput=useRef(initial?catalogInput(initial):blank),[input,setInput]=useState(initialInput.current),[baseline,setBaseline]=useState(JSON.stringify(initialInput.current));
 const [file,setFile]=useState<File|null>(null),[preview,setPreview]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');const pending=useRef(false),id=useRef(initial?.id??null),drafts=useManagementDrafts();
 const [customValid,setCustomValid]=useState(true),[rulesReset,setRulesReset]=useState(0);
 useEffect(()=>{if(!file){setPreview(null);return;}const path=URL.createObjectURL(file);setPreview(path);return()=>URL.revokeObjectURL(path);},[file]);
 const dirty=JSON.stringify(input)!==baseline||Boolean(file)||!customValid;function update<K extends keyof StoreCatalogInput>(field:K,value:StoreCatalogInput[K]){setInput(old=>({...old,[field]:value}));}
 async function save(event?:FormEvent){event?.preventDefault();if(pending.current)return false;if(!customValid){setError('Confira os nomes e valores das propriedades personalizadas.');return false;}if(!input.name.trim()||input.name.length>80||(input.description?.length??0)>500||input.image_url&&!/^https:\/\//i.test(input.image_url)){setError('Confira nome, descrição e imagem HTTPS.');return false;}pending.current=true;setBusy(true);setError('');let uploaded:string|null=null;
  try{let next={...input,name:input.name.trim(),description:input.description?.trim()||null};
   if(!id.current){const created=await saveCatalogItem(systemId,null,{...next,image_path:null});if(!created.item_id)throw Error('Item criado sem identificação.');id.current=created.item_id;onSaved();if(!file){onClose();return true;}}
   if(file){uploaded=await uploadStoreImage(systemId,id.current!,file);next={...next,image_path:uploaded,image_url:null};}
   await saveCatalogItem(systemId,id.current!,next);const previous=initialInput.current.image_path;initialInput.current={...next,expected_revision:next.expected_revision+1};setInput(initialInput.current);setBaseline(JSON.stringify(initialInput.current));setFile(null);onSaved();onClose();
   if(previous&&previous!==next.image_path)void deleteStoreImage(previous).catch(()=>{});return true;
  }catch(reason){if(uploaded&&id.current){try{const committed=await getCatalogItem(systemId,id.current);if(committed.image_path===uploaded){onSaved();onClose();return true;}await deleteStoreImage(uploaded);}catch{setInput(old=>({...old,image_path:uploaded,image_url:null}));setFile(null);}}
   setError((reason instanceof Error?reason.message:'Não foi possível salvar.')+(!initial&&id.current?' O item já foi criado; tente novamente para concluir.':''));return false;
  }finally{pending.current=false;setBusy(false);}
 }
 useManagementDraft('store-catalog-item',{dirty,saving:busy,save,discard:()=>{setInput(initialInput.current);setFile(null);setCustomValid(true);setRulesReset(value=>value+1);}});
 function close(){if(pending.current)return;if(drafts)drafts.requestNavigation(onClose,['store-catalog-item']);else onClose();}
 return <Modal open title={initial?'Editar item':'Adicionar item'} onClose={close} busy={busy}><form className="admin-form" onSubmit={e=>void save(e)}><fieldset disabled={busy}><legend>Item do catálogo</legend><label>Nome do item<input required maxLength={80} value={input.name} onChange={e=>update('name',e.target.value)}/></label><label>Descrição<textarea maxLength={500} value={input.description??''} onChange={e=>update('description',e.target.value||null)}/></label><label>Tipo<select aria-label="Tipo do item" value={input.item_type} onChange={e=>{
  const type=e.target.value as StoreCatalogInput['item_type'];
  setInput(old=>({...old,item_type:type,equipment:type==='equipment'?old.equipment:undefined,
    item_rules:type==='consumable'||!old.item_rules?.consumable?old.item_rules:{...old.item_rules,consumable:undefined}}));
 }}><option value="consumable">Consumível</option><option value="equipment">Equipamento</option><option value="misc">Outro</option></select></label>
  {(['category','rarity'] as const).map(kind=><label key={kind}>{kind==='category'?'Categoria':'Raridade'}<select aria-label={kind==='category'?'Categoria do item':'Raridade do item'} value={input[kind==='category'?'category_id':'rarity_id']??''} onChange={e=>update(kind==='category'?'category_id':'rarity_id',e.target.value||null)}><option value="">Sem classificação</option>{taxonomy.filter(term=>term.kind===kind&&(term.is_active||term.id===input[kind==='category'?'category_id':'rarity_id'])).map(term=><option key={term.id} value={term.id}>{term.name}{term.is_active?'':' (inativa)'}</option>)}</select></label>)}
  {input.item_type==='equipment'&&<ItemEquipmentConfigurationEditor systemId={systemId} category={input.category_id} equipment={input.equipment} onChange={value=>update('equipment',value)}/>}
  <ItemRulesEditor key={rulesReset} systemId={systemId} consumable={input.item_type==='consumable'} rules={input.item_rules}
    onChange={value=>update('item_rules',value)} onCustomValidity={setCustomValid}/>
  {preview?<img src={preview} className="admin-preview-image" alt="Prévia do item"/>:id.current?<StoreItemImage systemId={systemId} itemId={id.current} path={input.image_path} url={input.image_url} className="admin-preview-image"/>:null}
  <label>Imagem do item<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const selected=e.target.files?.[0]??null,problem=selected?storeImageFileError(selected):null;if(problem){setError(problem);e.target.value='';return;}setFile(selected);}}/></label><small>JPEG, PNG ou WebP até 5 MB; acesso privado conforme o sistema.</small><label>URL HTTPS existente<input type="url" maxLength={2048} value={input.image_url??''} onChange={e=>{update('image_url',e.target.value||null);update('image_path',null);setFile(null);}}/></label>{(file||input.image_path||input.image_url)&&<button type="button" onClick={()=>{setFile(null);update('image_path',null);update('image_url',null);}}>Remover imagem</button>}
  </fieldset><ManagementState error={error}/><button type="submit" disabled={busy}>{busy?'Salvando…':'Salvar item'}</button></form></Modal>;
}
