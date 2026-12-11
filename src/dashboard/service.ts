import { IngestionService, type Config } from '../ingestion/service.js';
import { RetrievalService } from '../retrieval/service.js';
import { IngestError } from '../ingestion/contracts.js';
import { permittedFile } from '../security/permitted-path.js';
import { join } from 'node:path';

export interface Node { id:string; type:string; project_id:string; session_id?:string; created_at?:string; occurred_at?:string|null; source_refs:string[]; record_origin:string; data:Record<string,any> }
export class DashboardService {
  constructor(private store:IngestionService, private config:Config, private retrieval=new RetrievalService(store,config)) {}
  private graph(project:string) {
    this.store.project(project);
    const g=this.store.snapshot();
    const nodes:Node[]=g.nodes.map((r:any)=>({...r.n.properties,type:r.n.labels[0],data:JSON.parse(r.n.properties.data??'{}')})).filter((n:Node)=>n.project_id===project);
    const ids=new Set(nodes.map(n=>n.id));
    const edges=g.edges.map((r:any)=>({...r.r.properties,from:r.from,to:r.to,relationship:r.r.type})).filter((e:any)=>ids.has(e.from)&&ids.has(e.to));
    return {nodes,edges};
  }
  overview(project:string) {
    const {nodes,edges}=this.graph(project);
    return {project,provenance:{delivery:'live service read',projection:'journal replay on startup',capture:'explicit imports; no background capture',mock:false},
      sessions:nodes.filter(n=>n.type==='Session').map(n=>({...n,event_count:nodes.filter(e=>e.session_id===n.session_id&&e.type!=='Session').length})),
      learnings:nodes.filter(n=>n.type==='Learning').filter(n=>!nodes.some(m=>m.type==='Learning'&&m.data.learning_id===n.data.learning_id&&m.data.version>n.data.version)),
      transfers:this.transfers(project),counts:{nodes:nodes.length,edges:edges.length}};
  }
  session(project:string,id:string) {
    const {nodes}=this.graph(project),session=nodes.find(n=>n.type==='Session'&&n.session_id===id);
    if(!session)throw new IngestError('MISSING_RESOURCE','Session not found in project');
    // Snapshot order is insertion/file order, not inferred wall-clock chronology.
    const events=nodes.filter(n=>n.type!=='Session'&&(n.session_id===id||n.data.session_id===id));
    return {session,tasks:events.filter(n=>n.type==='Task'),timeline:events.slice(0,300),truncated:events.length>300,ordering:'Imported file order; absent source timestamps remain unknown',
      artifacts:events.filter(n=>n.type==='Artifact'),outcomes:events.filter(n=>['Outcome','Validation'].includes(n.type)),findings:events.filter(n=>n.type==='Finding'),coverage:session.data.coverage??[],objective:events.some(n=>n.type==='Task')?'separately recorded task context':'Missing task evidence'};
  }
  learning(project:string,id:string,version?:number) {
    const {nodes}=this.graph(project);
    if(!nodes.some(n=>n.type==='Learning'&&n.data.learning_id===id))throw new IngestError('MISSING_RESOURCE','Learning not found in project');
    const history=nodes.filter(n=>n.type==='Learning'&&n.data.learning_id===id).sort((a,b)=>a.data.version-b.data.version);
    const selected=version?history.find(n=>n.data.version===version):history.at(-1);
    if(!selected)throw new IngestError('MISSING_RESOURCE','Learning version not found');
    // Same read-only explanation service as MCP. Missing sources must not hide the lesson itself.
    let explanation=null,missing_evidence:string|null=null;
    try{explanation=this.retrieval.explain({learning_id:id,...(version?{version}:{})});}catch{missing_evidence='Supporting evidence unavailable; inspect source references';}
    return {selected,history,explanation,missing_evidence,finding:nodes.find(n=>n.id===selected.data.finding_id)??null,correction:nodes.find(n=>n.id===selected.data.correction_evidence?.action_id)??null,
      reports:nodes.filter(n=>n.type==='Validation'&&selected.source_refs.some(ref=>n.source_refs.includes(ref)))};
  }
  transfers(project:string) {
    const {nodes,edges}=this.graph(project),tasks=nodes.filter(n=>n.type==='Task');
    return this.store.operations().filter(o=>o.result?.retrieval_id&&tasks.some(n=>n.data.retrieval_id===o.result.retrieval_id)).map(o=>{
      const task=tasks.find(n=>n.data.retrieval_id===o.result.retrieval_id)!;
      const session=nodes.find(n=>n.type==='Session'&&n.session_id===task.session_id);
      return {task,audit:o.result,provenance:'replayed historical retrieval; no new retrieval executed',session:session??null,
        retrieved_edges:edges.filter((e:any)=>e.from===task.id&&e.relationship==='RETRIEVED'),
        checks:nodes.filter(n=>n.type==='Validation'&&n.session_id===task.session_id),advice_followed:task.data.advice_followed??'unknown'};
    }).sort((a,b)=>b.checks.length-a.checks.length);
  }
  node(project:string,id:string) {
    const node=this.graph(project).nodes.find(n=>n.id===id);if(!node)throw new IngestError('MISSING_RESOURCE','Node not found in project');return node;
  }
  nearby(project:string,id:string,depth=1) {
    this.node(project,id);const g=this.graph(project),chosen=new Set([id]),edges:any[]=[];let frontier=[id],truncated=false;
    const rank:Record<string,number>={DERIVED_FROM:0,RESOLVES:1,VALIDATED_BY:2,RETRIEVED:3,HAS_CONTEXT:4};
    for(let d=0;d<depth;d++){
      const next:string[]=[];
      for(const seed of frontier)for(const e of g.edges.filter((e:any)=>e.from===seed||e.to===seed).sort((a:any,b:any)=>(rank[a.relationship]??10)-(rank[b.relationship]??10))){
        if(edges.some(x=>x.id===e.id))continue;
        const other=e.from===seed?e.to:e.from;
        if(edges.length>=40||(!chosen.has(other)&&chosen.size>=24)){truncated=true;continue;}
        edges.push(e);if(!chosen.has(other)){chosen.add(other);next.push(other);}
      }frontier=next;
    }
    return {nodes:g.nodes.filter(n=>chosen.has(n.id)).map(n=>({...n,data:{summary:this.summary(n)}})),edges,truncated,depth};
  }
  private summary(n:Node) {return String(n.data.lesson??n.data.claim??n.data.task??n.data.resource??n.data.report_id??n.data.kind??n.type).slice(0,220);}
  evidence(project:string,ref:string,start=1) {
    this.store.project(project);
    if(!/^source:[a-f0-9]{64}(?:#L[1-9]\d*)?$/.test(ref))throw new IngestError('MISSING_EVIDENCE','Invalid evidence reference');
    try {
      const evidence=this.store.readEvidence(project,ref);
      permittedFile(join(this.config.store,evidence.stored),[join(this.config.store,'evidence')]);
      const lines=evidence.content.split('\n'),line=Number(/#L(\d+)$/.exec(ref)?.[1]??start);
      if(line>lines.length)throw new Error();
      const content=lines.slice(line-1,line+39).join('\n');
      return {source_ref:ref,provenance:'stored redacted import',start_line:line,total_lines:lines.length,content:content.slice(0,24000),truncated:content.length>24000,next_line:line+40<=lines.length?line+40:null};
    }catch{throw new IngestError('MISSING_EVIDENCE','Stored redacted evidence is unavailable');}
  }
}
