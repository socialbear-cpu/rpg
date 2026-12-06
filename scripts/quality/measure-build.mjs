import{readdirSync,readFileSync,mkdirSync,writeFileSync}from'node:fs';import{gzipSync}from'node:zlib';import{join}from'node:path';
const base='frontend/.next/static';const files=readdirSync(base,{recursive:true}).filter(f=>/\.(js|css)$/.test(f)).map(file=>{const bytes=readFileSync(join(base,file));return{file,bytes:bytes.length,gzip:gzipSync(bytes).length}});
const sum=extension=>files.filter(f=>f.file.endsWith(extension)).reduce((total,f)=>total+f.gzip,0);
const report={scope:'Aggregate build artifacts, not per-route transfer or user latency',javascriptGzipBytes:sum('.js'),cssGzipBytes:sum('.css'),budget:{javascriptGzipBytes:500000,cssGzipBytes:80000}};
mkdirSync('test-results',{recursive:true});writeFileSync('test-results/build-performance.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
if(report.javascriptGzipBytes>report.budget.javascriptGzipBytes||report.cssGzipBytes>report.budget.cssGzipBytes)throw new Error('Build artifact budget exceeded; inspect route assets before raising the budget');
