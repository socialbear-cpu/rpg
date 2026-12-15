import {readFileSync,readdirSync} from 'node:fs';
import {resolve,isAbsolute} from 'node:path';import {pathToFileURL} from 'node:url';
import { parseTapResult } from './tap-result.mjs';
const source=process.env.RPG_TEST_PG_MODULE;if(!source)throw Error('Set RPG_TEST_PG_MODULE to the locally installed pg client (test tools only).');
const module=await import(isAbsolute(source)?pathToFileURL(source).href:source),Client=module.default?.Client??module.Client;
const database=process.env.RPG_TEST_DATABASE??'rpg_phase3_tests',port=Number(process.env.RPG_TEST_PG_PORT??55439);
if(!/^rpg_phase[345]_tests(?:_[a-z0-9_]+)?$/.test(database))throw Error('Only disposable phase3/4/5 databases are allowed.');
const setup=['setup','setup-before-phase3','setup-before-phase4','setup-before-phase5'].includes(process.argv[2]);
const client=new Client({host:'127.0.0.1',port,user:'postgres',database:setup?'postgres':database});
await client.connect();
try{
 if(setup){
  if((await client.query('SELECT 1 FROM pg_database WHERE datname=$1',[database])).rowCount)throw Error('Test database already exists; refuse overwriting it.');
  await client.query('CREATE DATABASE '+database);await client.end();
  const target=new Client({host:'127.0.0.1',port,user:'postgres',database});await target.connect();
  try{await target.query(readFileSync(resolve('database/tests/local-auth-storage-bootstrap.sql'),'utf8'));
   for(const name of readdirSync('supabase/migrations').filter(n=>n.endsWith('.sql')&&(process.argv[2]!=='setup-before-phase3'||n<'20261207131242')&&(process.argv[2]!=='setup-before-phase4'||n<'20261207170000')&&(process.argv[2]!=='setup-before-phase5'||n<'20261208030145')).sort()){
    try{await target.query(readFileSync(resolve('supabase/migrations',name),'utf8'));}catch(error){throw Error(`Migration ${name}: ${error.message}`);}
   }
   console.log('Disposable local PostgreSQL schema initialized: '+database);
  }finally{await target.end();}
 }else{
  for(const file of process.argv.slice(2)){
   if(!/^(supabase\/tests|database\/(migrations|tests))\/[\w.-]+\.sql$/.test(file))throw Error('Expected a repository SQL test or migration path.');
   const sql=readFileSync(resolve(file),'utf8');
   const result=await client.query(sql);
   if(file.startsWith('supabase/tests/')&&/\b(?:plan|no_plan)\s*\(/i.test(sql)){
    const results=Array.isArray(result)?result:[result];
    const output=results.flatMap(({rows})=>rows.flatMap(Object.values))
      .filter(value=>typeof value==='string').join('\n');
    const report=parseTapResult(output);
    console.log(file+': '+JSON.stringify(report));
    if(!report.passed){console.error(output);process.exitCode=1;}
   }else{
    console.log(file+': '+JSON.stringify(Array.isArray(result)?result.at(-1)?.rows:result.rows));
   }
  }
 }
}finally{await client.end().catch(()=>{});}
