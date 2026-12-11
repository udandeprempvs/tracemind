import { Database, type ParamValue } from '@relate/relate';
import { existsSync, mkdirSync, openSync, closeSync, writeFileSync, fsyncSync, renameSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { permittedFile } from '../security/permitted-path.js';
import { inputSchema, eventSchema, hash, nodeId, typeOf, validateEvent, IngestError, nodeSchema, edgeSchema, type Event } from './contracts.js';
import { parseLog, evidenceEvents, type Rejection } from './adapter.js';
import { redact, redactDocument } from './redact.js';
export interface ProjectConfig { repository:string; allowed_roots:string[] }
export interface Config { store:string; projects:Record<string,ProjectConfig>; secrets?:string[] }
interface Accepted { event:Event; content_hash:string }
interface Batch { schema_version:1; request_key:string; fingerprint:string; project_id:string; session_id:string; thread_id:string|null; created_at:string; events:Accepted[]; rejected:Rejection[]; evidence:{source:string; stored:string; original_path:string|null}[]; summary:Summary }
export interface Summary { session_id:string; imported:number; duplicates:number; rejected:number; conflicts:number; coverage:Record<string,unknown>; unresolved_references:string[]; projection_status:'complete'|'pending' }
function durable(path:string,value:unknown) {
  const temp=path+'.tmp';const fd=openSync(temp,'w',0o600);
  try {writeFileSync(fd,JSON.stringify(value));fsyncSync(fd);} finally {closeSync(fd);}
  renameSync(temp,path);const dir=openSync(join(path,'..'),'r');try{fsyncSync(dir);}finally{closeSync(dir);}
}
export function graphId(e:Event):string {return typeOf(e)==='Artifact'?hash([e.project_id,e.payload.data.resource,e.payload.data.revision??e.payload.data.content_hash]):nodeId(e.project_id,e.session_id,e.event_id);}
export class IngestionService {
  private db:Database; private conn; private batches:Batch[]=[];
  constructor(private config:Config) {
    mkdirSync(config.store,{recursive:true,mode:0o700});for(const d of ['journal','evidence','operations'])mkdirSync(join(config.store,d),{recursive:true,mode:0o700});
    try {this.db=Database.open(join(config.store,'memory.rl'));this.conn=this.db.connect();}catch{throw new IngestError('STORAGE_UNAVAILABLE','Store unavailable or already owned by another writer',true);}
    this.migrate();
    this.batches=readdirSync(join(config.store,'journal')).filter(f=>f.endsWith('.json')).sort().map(f=>{
      const b=JSON.parse(readFileSync(join(config.store,'journal',f),'utf8')) as Batch;
      if(b.schema_version!==1)throw new IngestError('SCHEMA_VERSION','Unsupported journal version');
      for(const a of b.events){eventSchema.parse(a.event);validateEvent(a.event);}
      return b;
    });
    this.replay();
  }
  private migrate() {
    const path=join(this.config.store,'schema.json');
    const version=existsSync(path)?JSON.parse(readFileSync(path,'utf8')).schema_version:0;
    if(version!==0&&version!==1)throw new IngestError('SCHEMA_VERSION','Unsupported schema version; explicit migration required');
    // Migration 0 -> 1 establishes the fixed ontology and logical execution/learning layers.
    if(version===0&&this.conn.query('MATCH (n) RETURN n.id AS id LIMIT 1').rows.length)throw new IngestError('SCHEMA_VERSION','Existing graph has no schema manifest; explicit migration required');
    if(version===0)durable(path,{schema_version:1,migrations:['0->1: fixed ontology, immutable event projection'],applied_at:new Date().toISOString()});
  }
  private read(path:string,roots:string[]):string {
    try {const actual=permittedFile(path,roots);if(statSync(actual).size>16_000_000)throw new IngestError('INVALID_SCHEMA','Evidence exceeds 16 MB');return readFileSync(actual,'utf8');}
    catch(e){if(e instanceof IngestError)throw e;throw new IngestError('DISALLOWED_SCOPE','Missing evidence or path outside configured project roots');}
  }
  private storedEvidence(source:string,text:string,original:string|null):{source:string;stored:string;original_path:string|null} {
    const clean=redactDocument(text,this.config.secrets);const name=hash(clean)+'.json';const path=join(this.config.store,'evidence',name);
    if(!existsSync(path))durable(path,{schema_version:1,content:clean});
    return {source: redactedString(source,this.config.secrets),stored:`evidence/${name}`,original_path:original?redactedString(original,this.config.secrets):null};
  }
  ingest(value:unknown, options:{afterJournal?:()=>void}={}):Summary {
    const parsed=inputSchema.safeParse(value);if(!parsed.success)throw new IngestError('INVALID_SCHEMA','Invalid ingest_session input');const input=parsed.data;
    const project=this.config.projects[input.project_id];if(!project)throw new IngestError('DISALLOWED_SCOPE','Project is not configured');
    try {if(realpathSync(input.repository)!==realpathSync(project.repository)||!statSync(input.repository).isDirectory())throw new Error();}catch{throw new IngestError('DISALLOWED_SCOPE','Repository does not match configured project');}
    const text='path' in input.session_log?this.read(input.session_log.path,project.allowed_roots):input.session_log.content;
    const logicalSource=hash('path' in input.session_log?realpathSync(input.session_log.path):[input.project_id,input.session_id??'auto',input.session_log.format]);
    const source=this.sourceFor(logicalSource,text);
    const now=new Date().toISOString();const log=parseLog(text,input.session_log.format,input.project_id,input.session_id,source,now);
    const evidence=[{path:logicalSource,original_path:'path' in input.session_log?realpathSync(input.session_log.path):null,text,kind:'log'}];
    for(const item of input.supporting_evidence)evidence.push({path:realEvidencePath(item.path,project.allowed_roots),original_path:realEvidencePath(item.path,project.allowed_roots),text:this.read(item.path,project.allowed_roots),kind:item.kind});
    const currentSources=new Map(evidence.map(e=>[this.sourceFor(e.path,e.text),e.text]));
    const stableSources=new Map(evidence.map(e=>[this.sourceFor(e.path,e.text),`source:${hash(e.path)}`]));
    for(const event of log.events)if(event.event_type==='action'&&typeof event.payload.data.source_line==='number')event.payload.data.source_identity=logicalSource;
    const fingerprint=hash({input,text,evidence});const request_key=hash([input.project_id,input.request_id]);
    const old=this.batches.find(b=>b.request_key===request_key);
    if(old){if(old.fingerprint!==fingerprint)throw new IngestError('IDEMPOTENCY_CONFLICT','request_id already used with different input');this.replay();return {...old.summary,projection_status:'complete',unresolved_references:this.unresolved(input.project_id,log.session_id)};}
    if(log.thread_id&&this.batches.some(b=>b.project_id===input.project_id&&b.session_id===log.session_id&&b.thread_id&&b.thread_id!==log.thread_id))throw new IngestError('SESSION_CONFLICT','Session already attached to another CLI thread');
    for(const item of evidence.slice(1)) {
      const ref=this.sourceFor(item.path,item.text);
      try {log.events.push(...evidenceEvents(item.kind as 'validation'|'artifact'|'task'|'context',item.text,item.path,ref,input.project_id,log.session_id,now));}
      catch{log.rejected.push({source_ref:ref,code:'INVALID_SUPPORTING_EVIDENCE',record:item.text});}
    }
    const known=new Map(this.batches.flatMap(b=>b.events).map(a=>[nodeId(a.event.project_id,a.event.session_id,a.event.event_id),a]));
    const accepted:Accepted[]=[];let duplicates=0,conflicts=0;
    for(const raw of log.events) {
      try{validateEvent(raw);}catch(e){log.rejected.push({source_ref:raw.source_ref,code:e instanceof IngestError?e.code:'INVALID_SCHEMA',record:raw});continue;}
      const unavailable=raw.payload.links.flatMap(l=>l.evidence_refs).find(ref=>!this.evidenceExists(input.project_id,ref,currentSources));
      if(unavailable){log.rejected.push({source_ref:raw.source_ref,code:'MISSING_EVIDENCE',record:raw});continue;}
      const event=eventSchema.parse(redact(raw,this.config.secrets));
      const {received_at:_,...semantic}=raw;
      // Envelope evidence versions change when a log grows; event identity does not.
      const comparable={...semantic,source_ref:stableReference(semantic.source_ref,stableSources),payload:{...semantic.payload,links:semantic.payload.links.map(l=>({...l,evidence_refs:l.evidence_refs.map(ref=>stableReference(ref,stableSources))}))}};
      const content_hash=hash(comparable);const id=nodeId(raw.project_id,raw.session_id,raw.event_id);const prior=known.get(id);
      if(prior){if(prior.content_hash===content_hash)duplicates++;else{conflicts++;log.rejected.push({source_ref:event.source_ref,code:'EVENT_CONFLICT',record:event});}continue;}
      const a={event,content_hash};accepted.push(a);known.set(id,a);
    }
    // Endpoint checks use the entire candidate set; bad edges never enter the journal.
    const invalid=new Set<string>();
    for(const a of accepted)for(const link of a.event.payload.links){
      const target=known.get(nodeId(a.event.project_id,a.event.session_id,link.target_event_id));
      const validation=link.validation_event_id?known.get(nodeId(a.event.project_id,a.event.session_id,link.validation_event_id)):undefined;
      if((target&&typeOf(target.event)!==link.target_type)||(link.validation_event_id&&validation&&typeOf(validation.event)!=='Validation'))invalid.add(a.event.event_id);
    }
    // Resolve constraints from prior pending links as new targets arrive, too.
    for(const previous of this.all())for(const link of previous.payload.links) {
      const candidate=accepted.find(a=>a.event.event_id===link.target_event_id && a.event.session_id===previous.session_id && a.event.project_id===previous.project_id);
      if(candidate&&typeOf(candidate.event)!==link.target_type)invalid.add(candidate.event.event_id);
      const validation=accepted.find(a=>a.event.event_id===link.validation_event_id && a.event.session_id===previous.session_id && a.event.project_id===previous.project_id);
      if(validation&&typeOf(validation.event)!=='Validation')invalid.add(validation.event.event_id);
    }
    for(const id of invalid){const a=accepted.find(a=>a.event.event_id===id)!;log.rejected.push({source_ref:a.event.source_ref,code:'INVALID_ONTOLOGY',record:a.event});}
    const events=accepted.filter(a=>!invalid.has(a.event.event_id));
    const observed=[...events.map(a=>a.event),...log.events.filter(e=>known.has(nodeId(e.project_id,e.session_id,e.event_id))&&!invalid.has(e.event_id)&&!log.rejected.some(r=>r.source_ref===e.source_ref))];
    log.coverage.objective=observed.some(e=>e.event_type==='task')?'supplied':'missing; link task evidence separately';
    log.coverage.observed_event_types=[...new Set(observed.map(e=>e.event_type))];
    const summary:Summary={session_id:log.session_id,imported:events.length,duplicates,rejected:log.rejected.length,conflicts,coverage:redact(log.coverage,this.config.secrets) as Record<string,unknown>,unresolved_references:[],projection_status:'pending'};
    const batch:Batch={schema_version:1,request_key,fingerprint,project_id:input.project_id,session_id:log.session_id,thread_id:log.thread_id,created_at:now,events,rejected:redact(log.rejected.map(r=>({...r,record:typeof r.record==='string'?{redacted_source_ref:r.source_ref}:r.record})),this.config.secrets) as Rejection[],evidence:evidence.map(e=>this.storedEvidence(this.sourceFor(e.path,e.text),e.text,e.original_path)),summary};
    const name=`${String(this.batches.length).padStart(10,'0')}-${request_key}.json`;
    durable(join(this.config.store,'journal',name),batch);this.batches.push(batch);
    options.afterJournal?.();
    try{this.replay();}catch{throw new IngestError('STORAGE_UNAVAILABLE','Events journaled; restart or retry to resume projection',true);}
    return {...summary,unresolved_references:this.unresolved(input.project_id,log.session_id),projection_status:'complete'};
  }
  private all(){return this.batches.flatMap(b=>b.events.map(a=>a.event));}
  private unresolved(project?:string,session?:string):string[] {
    const all=this.all();const index=new Map(all.map(e=>[nodeId(e.project_id,e.session_id,e.event_id),e]));const missing:string[]=[];
    for(const e of all.filter(e=>(!project||e.project_id===project)&&(!session||e.session_id===session)))for(const l of e.payload.links)for(const id of [l.target_event_id,...(l.validation_event_id?[l.validation_event_id]:[])])if(!index.has(nodeId(e.project_id,e.session_id,id)))missing.push(`${e.event_id}:${l.relationship}:${id}`);
    return [...new Set(missing)].sort();
  }
  replay() {
    const all=this.all();const index=new Map(all.map(e=>[nodeId(e.project_id,e.session_id,e.event_id),e]));
    this.conn.begin();
    try {
      for(const b of this.batches) {
        const id=nodeId(b.project_id,b.session_id,'$session');
        this.putNode('Session',id,{id,schema_version:1,project_id:b.project_id,session_id:b.session_id,created_at:b.created_at,source_refs:b.evidence.map(e=>e.source),record_origin:'imported',layer:'execution'});
        for(const a of b.events){const e=a.event;const eid=graphId(e);this.putNode(typeOf(e),eid,{id:eid,event_id:e.event_id,schema_version:1,project_id:e.project_id,session_id:e.session_id,created_at:e.occurred_at??e.received_at,occurred_at:e.occurred_at,source_refs:[e.source_ref],record_origin:e.record_origin,layer:'execution',data:JSON.stringify(e.payload.data),correlation_ids:e.correlation_ids});
          const rel=({Task:'HAS_TASK',Action:'HAS_ACTION',Context:'HAS_CONTEXT'} as Record<string,string>)[typeOf(e)];
          if(rel)this.putEdge(id,eid,rel,{source_refs:[e.source_ref],record_origin:e.record_origin,project_id:e.project_id});
        }
      }
      for(const b of this.batches) {
        const same=this.batches.filter(p=>p.project_id===b.project_id&&p.session_id===b.session_id);
        const sources=[...new Set(same.flatMap(p=>p.evidence.map(e=>e.source)))].sort();
        const manifests=[...new Map(same.map(p=>[hash(p.summary.coverage),p.summary.coverage])).values()];
        this.conn.query('MATCH (n:Session {id:$id}) SET n.source_refs=$sources, n.data=$data',{id:nodeId(b.project_id,b.session_id,'$session'),sources,data:JSON.stringify({thread_ids:[...new Set(same.map(p=>p.thread_id).filter(Boolean))],coverage:manifests})});
      }
      for(const e of all)for(const l of e.payload.links) {
        const target=index.get(nodeId(e.project_id,e.session_id,l.target_event_id));
        const validation=l.validation_event_id?index.get(nodeId(e.project_id,e.session_id,l.validation_event_id)):undefined;
        if(!target||typeOf(target)!==l.target_type||(l.validation_event_id&&(!validation||typeOf(validation)!=='Validation')))continue;
        this.putEdge(graphId(e),graphId(target),l.relationship,{schema_version:1,project_id:e.project_id,source_refs:l.evidence_refs,record_origin:l.record_origin,extraction_version:l.extraction_version??null,uncertainty:l.uncertainty??null,validation_id:validation?graphId(validation):null});
      }
      const groups=new Map<string,Event[]>();
      for(const e of all)if(e.event_type==='action'&&typeof e.payload.data.source_line==='number') {
        const key=hash([e.project_id,e.session_id,e.payload.data.source_identity??e.source_ref.split('#L')[0]]);
        const group=groups.get(key)??[];group.push(e);groups.set(key,group);
      }
      for(const group of groups.values()) {
        group.sort((a,b)=>Number(a.payload.data.source_line)-Number(b.payload.data.source_line));
        for(let i=1;i<group.length;i++) {const before=group[i-1]!,after=group[i]!;this.putEdge(graphId(before),graphId(after),'NEXT',{source_refs:[before.source_ref,after.source_ref],record_origin:'observed',project_id:before.project_id});}
      }
      for(const operation of this.operations()) {
        for(const n of operation.nodes)this.putNode(n.type,n.id,{...n,data:JSON.stringify(n.data)});
        for(const e of operation.edges)this.putEdge(e.from,e.to,e.relationship,e.properties);
      }
      this.conn.commit();this.db.checkpoint();
    }catch(e){this.conn.rollback();throw e;}
    durable(join(this.config.store,'checkpoint.json'),{schema_version:1,batches:this.batches.length,events:all.length,unresolved_references:this.unresolved()});
  }
  private putNode(type:string,id:string,properties:Record<string,ParamValue>) {
    if(this.conn.query('MATCH (n {id:$id}) RETURN n.id AS id',{id}).rows.length)return;
    this.conn.query(`CREATE (n:${type}) SET n = $properties`,{properties});
  }
  private putEdge(from:string,to:string,type:string,properties:Record<string,ParamValue>) {
    const id=hash([from,to,type,properties]);
    if(this.conn.query('MATCH ()-[r {id:$id}]->() RETURN r.id AS id',{id}).rows.length)return;
    this.conn.query(`MATCH (a {id:$from}), (b {id:$to}) CREATE (a)-[r:${type}]->(b) SET r = $properties`,{from,to,properties:{...properties,id,schema_version:1}});
  }
  private sourceFor(path:string,text:string) {return `source:${hash([path,hash(redactDocument(text,this.config.secrets))])}`;}
  private evidenceExists(project:string,ref:string,current:Map<string,string>) {
    const match=/^(source:[a-f0-9]{64})(?:#L([1-9]\d*))?$/.exec(ref);
    if(!match)return false;
    let text=current.get(match[1]!);
    if(text===undefined){try{text=this.readEvidence(project,ref).content;}catch{return false;}}
    return !match[2]||Number(match[2])<=text.split('\n').length;
  }
  readEvidence(project_id:string,source_ref:string) {
    const base=source_ref.replace(/#L\d+$/,'');
    const evidence=this.batches.filter(b=>b.project_id===project_id).flatMap(b=>b.evidence).find(e=>e.source===base);
    if(!evidence)throw new IngestError('MISSING_EVIDENCE','Evidence reference not found in project');
    const content=JSON.parse(readFileSync(join(this.config.store,evidence.stored),'utf8')).content as string;
    const line=/#L([1-9]\d*)$/.exec(source_ref);
    if(source_ref!==base&&!line || line&&Number(line[1])>content.split('\n').length)throw new IngestError('MISSING_EVIDENCE','Evidence line is unavailable');
    return {...evidence,source_ref,content};
  }
  operations():any[] {return readdirSync(join(this.config.store,'operations')).filter(f=>f.endsWith('.json')).sort().map(f=>JSON.parse(readFileSync(join(this.config.store,'operations',f),'utf8')));}
  operation(key:string,fingerprint:string) {
    const prior=this.operations().find(o=>o.key===key);
    if(prior&&prior.fingerprint!==fingerprint)throw new IngestError('IDEMPOTENCY_CONFLICT','Request already used with different input');
    if(prior)this.replay();return prior?.result;
  }
  commitOperation(operation:{key:string;fingerprint:string;nodes:any[];edges:any[];result:unknown}) {
    const cached=this.operation(operation.key,operation.fingerprint);if(cached)return cached;
    const nodes=operation.nodes.map(n=>nodeSchema.parse(n));
    const existing=this.snapshot().nodes.map((r:any)=>r.n);
    const types=new Map<string,string>([...existing.map((n:any)=>[n.properties.id,n.labels[0]] as [string,string]),...nodes.map(n=>[n.id,n.type] as [string,string])]);
    for(const n of nodes)for(const ref of n.source_refs)this.readEvidence(n.project_id,ref);
    for(const e of operation.edges){edgeSchema.parse({...e.properties,relationship:e.relationship,from_type:types.get(e.from),to_type:types.get(e.to)});}
    const clean=redact({...operation,nodes},this.config.secrets) as typeof operation;
    durable(join(this.config.store,'operations',String(this.operations().length).padStart(10,'0')+'-'+hash(operation.key)+'.json'),clean);
    try{this.replay();}catch{throw new IngestError('STORAGE_UNAVAILABLE','Operation journaled; retry or restart',true);}
    return clean.result;
  }
  analysisGraph(project:string,session:string,focus:string,refs:string[]) {
    const nodes=new Map<string,any>(),priority=new Map<string,number>();let truncated=false;
    const decode=(n:any)=>({...n.properties,type:n.labels[0],data:JSON.parse(n.properties.data??'{}')});
    const add=(n:any,score=0)=>{const value=decode(n);if(!nodes.has(value.id))nodes.set(value.id,value);priority.set(value.id,Math.max(priority.get(value.id)??0,score));return value.id as string;};
    const stop=new Set(['analyze','session','please','about','with','from','that','this','which','there','their','should','separately','attached','reports','report','evidence','focus','and','the','for']);
    const terms=[...new Set((focus.toLowerCase().match(/[a-z0-9_.:/-]{3,}/g)??[]).filter(t=>!stop.has(t)))].sort((a,b)=>Number(/[0-9_.:/-]/.test(b))-Number(/[0-9_.:/-]/.test(a))||b.length-a.length).slice(0,8);
    // Exact line references and concrete resource terms outrank broad words such as dependency.
    for(const ref of refs){const rows=this.conn.query('MATCH (n {project_id:$project, session_id:$session}) WHERE $ref IN n.source_refs RETURN n LIMIT 8',{project,session,ref}).rows;for(const r of rows)add(r.n,2000);if(rows.length===8)truncated=true;}
    for(const term of terms){const rows=this.conn.query('MATCH (n {project_id:$project, session_id:$session}) WHERE toLower(n.data) CONTAINS $term RETURN n LIMIT 8',{project,session,term}).rows;for(const r of rows)add(r.n,/[0-9_.:/-]/.test(term)?1000:10);if(rows.length===8)truncated=true;}
    for(const label of ['Validation','Outcome','Artifact','Action','Task','ToolCall','Observation','Decision','Context']) {
      const rows=this.conn.query(`MATCH (n:${label} {project_id:$project, session_id:$session}) RETURN n LIMIT 4`,{project,session}).rows;for(const r of rows)add(r.n);if(rows.length===4)truncated=true;
    }
    const seeds=[...nodes.keys()].sort((a,b)=>(priority.get(b)??0)-(priority.get(a)??0)).slice(0,64);if(nodes.size>64)truncated=true;
    const seedPriority=new Map(priority),edgesById=new Map<string,any>();
    // Expand each prioritized seed independently: a common high-degree neighbor cannot
    // consume the global query limit before a specific later seed is inspected.
    for(const id of seeds){
      for(const direction of ['out','in'] as const){
        const query=direction==='out'?'MATCH (a {id:$id})-[r]->(b) WHERE a.project_id=$project AND b.project_id=$project RETURN a,r,b LIMIT 8':'MATCH (a)-[r]->(b {id:$id}) WHERE a.project_id=$project AND b.project_id=$project RETURN a,r,b LIMIT 8';
        const rows=this.conn.query(query,{id,project}).rows;if(rows.length===8)truncated=true;
        for(const item of rows){const row:any=item;const p=row.r.properties;add(row.a);add(row.b);edgesById.set(p.id,{from:row.a.properties.id,to:row.b.properties.id,relationship:row.r.type,source_refs:p.source_refs??[],record_origin:p.record_origin,extraction_version:p.extraction_version??null,uncertainty:p.uncertainty??null,validation_id:p.validation_id??null});}
      }
      if(edgesById.size>=80){truncated=true;break;}
    }
    const score=(e:any)=>Math.max(seedPriority.get(e.from)??0,seedPriority.get(e.to)??0);
    const edges=[...edgesById.values()].sort((a,b)=>score(b)-score(a)).slice(0,80);
    const neighborPriority=new Map<string,number>();
    for(const e of edges){const score=Math.max(seedPriority.get(e.from)??0,seedPriority.get(e.to)??0)/2;for(const id of [e.from,e.to])neighborPriority.set(id,Math.max(neighborPriority.get(id)??0,score));}
    const rank=(id:string)=>Math.max(seedPriority.get(id)??0,neighborPriority.get(id)??0);
    const ranked=[...nodes.values()].sort((a,b)=>rank(b.id)-rank(a.id)||Number(b.type==='Validation')-Number(a.type==='Validation'));
    const focused_ids=seeds.filter(id=>(seedPriority.get(id)??0)>0);
    return {nodes:ranked,edges,focused_ids,priorities:Object.fromEntries(seedPriority),truncated};
  }
  session(session_id:string) {
    const sessions=this.snapshot().nodes.map((r:any)=>r.n).filter((n:any)=>n.labels.includes('Session')&&n.properties.session_id===session_id);
    if(sessions.length!==1)throw new IngestError('MISSING_RESOURCE','Session missing or ambiguous');
    return sessions[0].properties as {project_id:string;session_id:string;source_refs:string[]};
  }
  project(project_id:string){const p=this.config.projects[project_id];if(!p)throw new IngestError('DISALLOWED_SCOPE','Project not configured');return p;}
  snapshot() {return {nodes:this.conn.query('MATCH (n) RETURN n').rows,edges:this.conn.query('MATCH (a)-[r]->(b) RETURN a.id AS from, r, b.id AS to').rows};}
}
function realEvidencePath(path:string,roots:string[]) {try{return permittedFile(path,roots);}catch{throw new IngestError('DISALLOWED_SCOPE','Missing evidence or path outside configured project roots');}}
function redactedString(s:string,secrets:string[]|undefined){return redact(s,secrets) as string;}

function stableReference(ref:string,sources:Map<string,string>){const base=ref.replace(/#L\d+$/,'');return sources.has(base)?ref.replace(base,sources.get(base)!):ref;}
