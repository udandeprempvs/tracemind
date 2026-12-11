import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { DashboardService } from './service.js';
import { IngestError } from '../ingestion/contracts.js';
import { permittedFile } from '../security/permitted-path.js';

export function dashboardServer(service:DashboardService,projects:string[],assets=resolve('dist/dashboard')) {
  return createServer((req,res)=>{
    const host=req.headers.host??'',allowed=/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host);
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'");
    const send=(status:number,data:unknown)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
    if(!allowed)return send(403,{error:'Loopback Host required'});
    if(req.headers.origin&&req.headers.origin!==`http://${host}`)return send(403,{error:'Cross-origin request denied'});
    if(req.method!=='GET')return send(405,{error:'Read-only endpoint'});
    try {
      const url=new URL(req.url??'/',`http://${host}`),p=url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
      const integer=(key:string,fallback:number,max:number)=>{const raw=url.searchParams.get(key);if(raw!==null&&!/^[1-9]\d*$/.test(raw))throw new IngestError('INVALID_SCHEMA','Invalid numeric parameter');const n=raw===null?fallback:Number(raw);if(!Number.isSafeInteger(n)||n>max)throw new IngestError('INVALID_SCHEMA','Numeric parameter out of range');return n;};
      if(p[0]==='api'){
        if(p.length===2&&p[1]==='projects')return send(200,{projects});
        if(p[1]!=='projects'||!p[2]||!projects.includes(p[2]))return send(404,{error:'Project unavailable'});
        const project=p[2];let result;
        if(p.length===3)result=service.overview(project);
        else if(p.length===5&&p[3]==='sessions')result=service.session(project,p[4]!);
        else if(p.length===5&&p[3]==='learnings')result=service.learning(project,p[4]!,url.searchParams.has('version')?integer('version',1,100000):undefined);
        else if(p.length===4&&p[3]==='story')result=service.story(project);
        else if(p.length===4&&p[3]==='graph')result=service.projectGraph(project);
        else if(p.length===4&&p[3]==='transfers')result=service.transfers(project);
        else if(p.length===5&&p[3]==='nodes')result=service.node(project,p[4]!);
        else if(p.length===5&&p[3]==='graph')result=service.nearby(project,p[4]!,integer('depth',1,2));
        else if(p.length===4&&p[3]==='evidence')result=service.evidence(project,url.searchParams.get('ref')??'',integer('start',1,1000000));
        else return send(404,{error:'Read endpoint not found'});
        return send(200,result);
      }
      const pathname=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname).replace(/^\//,'');
      const file=permittedFile(resolve(assets,pathname),[assets]);
      const mime:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
      res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'});res.end(readFileSync(file));
    }catch(e){
      if(e instanceof IngestError)return send(e.code==='INVALID_SCHEMA'?400:404,{error:e.message,code:e.code});
      return send(404,{error:'Resource unavailable'});
    }
  });
}
