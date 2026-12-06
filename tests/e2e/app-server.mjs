import{spawn}from'node:child_process';import{resolve}from'node:path';
const env={...process.env,SUPABASE_URL:'http://127.0.0.1:41901',SUPABASE_PUBLISHABLE_KEY:'synthetic-publishable',NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:41901',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'synthetic-publishable'};
if(!process.env.npm_execpath)throw new Error('Start acceptance through npm run test:e2e');
let child=spawn(process.execPath,[process.env.npm_execpath,'run','build','--workspace','@rpg/frontend'],{env,stdio:'inherit'});
const code=await new Promise((done,reject)=>{child.once('error',reject);child.once('exit',done)});if(code!==0)process.exit(code??1);
child=spawn(process.execPath,[resolve('node_modules/next/dist/bin/next'),'start','--hostname','127.0.0.1','--port','41900'],{cwd:resolve('frontend'),env,stdio:'inherit'});
process.on('SIGTERM',()=>child.kill('SIGTERM'));process.on('SIGINT',()=>child.kill('SIGINT'));child.once('exit',code=>process.exit(code??0));
