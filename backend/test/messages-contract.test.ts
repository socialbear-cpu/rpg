import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/create-app.js';
import { messageContentSchema, socialGroupActionSchemas } from '@rpg/contracts/messages';
const app=buildApp({nodeEnv:'development'});afterEach(async()=>{await app.close()});
describe('message HTTP contracts',()=>{
 it('publishes concrete successes for every direct and group operation',async()=>{await app.ready();const doc=app.swagger();for(const[path,item]of Object.entries(doc.paths!)){if(!/\/(direct-messages|social-groups)/.test(path))continue;for(const operation of Object.values(item! as Record<string,{responses?:Record<string,unknown>}>)){if(!operation?.responses)continue;const successes=Object.entries(operation.responses).filter(([status])=>/^2/.test(status));expect(successes.length,path).toBeGreaterThan(0);for(const[,response]of successes){const schema=(response as {content?:Record<string,{schema?:{properties?:unknown}}>}).content?.['application/json']?.schema;expect(schema?.properties,path).toBeDefined()}}}});
 it('keeps normalized input and strict mutation boundaries',()=>{expect(messageContentSchema.parse({content:' hello '})).toEqual({content:'hello'});expect(messageContentSchema.safeParse({content:'hi',sender_user_id:'fake'}).success).toBe(false);expect(socialGroupActionSchemas.create.parse({name:' Friends '})).toEqual({name:'Friends',user_ids:[]})});
});
