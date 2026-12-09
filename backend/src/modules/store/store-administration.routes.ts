import type {FastifyInstance} from 'fastify';import {z} from 'zod';
import {authOptions,errorSchema} from '../../http/route-options.js';
import {storeCatalogQuerySchema,storeCatalogInputSchema,storeCatalogPageSchema,storeCatalogItemSchema,storeTaxonomyInputSchema,storeOffersSchema,storeOffersQuerySchema,storeCurrencySchema,storeOfferAdministrationInputSchema,storeStockAdjustmentSchema,storeTransactionsSchema,storeTransactionQuerySchema,storeAdministrationMutationSchema} from '@rpg/contracts/store-administration';
const empty=z.strictObject({}),params=z.strictObject({systemId:z.uuid(),itemId:z.uuid().optional(),offerId:z.uuid().optional(),termId:z.uuid().optional()});
const failure=z.object({status:z.enum(['forbidden','not_found','invalid_input','conflict'])}),image=z.strictObject({image_path:z.string().nullable(),image_url:z.string().nullable()});
export async function storeAdministrationRoutes(app:FastifyInstance){
 const routes:Array<{method:'GET'|'POST'|'PUT'|'DELETE';url:string;action:string;input?:z.ZodType;query?:z.ZodType;output:z.ZodType}>=[
  {method:'GET',url:'/catalog',action:'catalog',query:storeCatalogQuerySchema,output:storeCatalogPageSchema},
  {method:'GET',url:'/catalog/:itemId',action:'item',output:storeCatalogItemSchema},
  {method:'POST',url:'/catalog',action:'save_item',input:storeCatalogInputSchema,output:storeAdministrationMutationSchema},
  {method:'PUT',url:'/catalog/:itemId',action:'save_item',input:storeCatalogInputSchema,output:storeAdministrationMutationSchema},
  ...(['duplicate','archive','restore','delete'] as const).map(action=>({method:'POST' as const,url:`/catalog/:itemId/${action}`,action:action+'_item',input:empty,output:storeAdministrationMutationSchema})),
  {method:'POST',url:'/taxonomy',action:'save_taxonomy',input:storeTaxonomyInputSchema,output:storeAdministrationMutationSchema},
  {method:'PUT',url:'/taxonomy/:termId',action:'save_taxonomy',input:storeTaxonomyInputSchema,output:storeAdministrationMutationSchema},
  {method:'DELETE',url:'/taxonomy/:termId',action:'delete_taxonomy',output:storeAdministrationMutationSchema},
  {method:'GET',url:'/offers',action:'offers',query:storeOffersQuerySchema,output:storeOffersSchema},
  {method:'GET',url:'/currency',action:'currency',output:storeCurrencySchema},
  {method:'PUT',url:'/offers/:offerId',action:'save_offer',input:storeOfferAdministrationInputSchema,output:storeAdministrationMutationSchema},
  {method:'POST',url:'/offers/:offerId/stock-adjustments',action:'adjust_stock',input:storeStockAdjustmentSchema,output:storeAdministrationMutationSchema},
  {method:'GET',url:'/transactions',action:'transactions',query:storeTransactionQuerySchema,output:storeTransactionsSchema},
  {method:'GET',url:'/api/v1/game-systems/:systemId/items/:itemId/image',action:'image',output:image},
 ];
 for(const route of routes)app.route({method:route.method,url:route.action==='image'?route.url:'/api/v1/owner/game-systems/:systemId/store'+route.url,...authOptions,schema:{...authOptions.schema,response:{200:route.action==='image'?{type:'object',required:['url'],properties:{url:{anyOf:[{type:'string'},{type:'null'}]}}}:z.toJSONSchema(route.output,{target:'draft-7'}),400:errorSchema,401:errorSchema,403:errorSchema,404:errorSchema,409:errorSchema,500:errorSchema}},handler:async(request,reply)=>{
  const p=params.safeParse(request.params),q=(route.query??empty).safeParse(request.query),input=(route.input??empty).safeParse(request.body??{});
  if(!p.success||!q.success||!input.success)return reply.code(400).send({error:'Configuração da loja inválida.'});
  const payload=(route.method==='GET'?q.data:input.data) as Record<string,unknown>,resource=p.data.itemId??p.data.offerId??p.data.termId??null;
  if(typeof payload.image_path==='string'&&(!resource||!payload.image_path.startsWith(`${p.data.systemId}/${resource}/`)))return reply.code(400).send({error:'Imagem inválida.'});
  try{const {data,error}=await request.supabase!.rpc('manage_store_administration',{p_action:route.action,p_system:p.data.systemId,p_resource:resource,p_payload:route.action==='transactions'?{...payload,include_stock_balances:true}:payload});if(error)throw error;
   const denied=failure.safeParse(data);if(denied.success)return reply.code(({forbidden:403,not_found:404,invalid_input:400,conflict:409} as const)[denied.data.status]).send({error:denied.data.status==='conflict'?'A informação mudou ou está em uso. Recarregue e confira os vínculos.':'Não foi possível executar esta ação da loja.'});
   const output=z.strictObject({status:z.literal('ok'),data:route.output}).parse(data).data;
   if(route.action!=='image')return reply.send(output);
   const value=image.parse(output);if(!value.image_path)return reply.send({url:value.image_url});
   if(!value.image_path.startsWith(`${p.data.systemId}/${resource}/`))throw Error('Invalid image scope');
   const signed=await request.supabase!.storage.from('system-item-images').createSignedUrl(value.image_path,60);if(signed.error||!signed.data?.signedUrl)throw Error('Unable to sign image');return reply.send({url:signed.data.signedUrl});
  }catch{return reply.code(500).send({error:'Não foi possível carregar a administração da loja.'});}
 }});
}
