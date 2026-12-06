import { z } from 'zod';
import type { FastifySchema } from 'fastify';

// Documentation only: Zod still owns request parsing and response serialization is unchanged.
export function documentContract(summary: string, success: z.ZodType, status = 200, body?: z.ZodType) {
  return { swaggerTransform: ({schema,url}:{schema:FastifySchema;url:string}) => ({url,schema:{...schema,summary,
    ...(body?{body:z.toJSONSchema(body,{io:'input',target:'openapi-3.0'})}:{}),
    response:{...(schema.response && typeof schema.response==='object' ? schema.response : {}),[status]:z.toJSONSchema(success,{io:'output',target:'openapi-3.0'})},
  }}) };
}
