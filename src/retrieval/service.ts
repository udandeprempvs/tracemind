import { getEncoding } from 'js-tiktoken';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { IngestionService, type Config } from '../ingestion/service.js';
import { hash, nodeId, IngestError } from '../ingestion/contracts.js';
import { retrieveInput, explainInput, retrievalResult, explanationResult } from './contracts.js';
const tokenizer=getEncoding('cl100k_base');
const tokenCount=(value:unknown)=>tokenizer.encode(JSON.stringify(value),[],[]).length;
const words=(s:string)=>new Set((s.toLowerCase().match(/[a-z]{4,}/g)??[]).filter(w=>!['with','when','from','that','this','have','only','must','before','after'].includes(w)).map(w=>w.replace(/(changes|changing)$/,'change').replace(/(ies)$/,'y').replace(/s$/,'')));
// Controlled generic trigger vocabulary: require both a lifecycle transition and async work
// when the stored condition names those two facets. This is not a domain policy inference.
const facets=(text:string)=>({
 lifecycle:/\b(lifecycle|transitions?|cancel(?:lation|led|ing)?|deactivat\w*|terminat\w*)\b/i.test(text)||/\b(state|status)\b[\s\S]{0,30}\b(chang\w*|updat\w*)\b/i.test(text),
 asynchronous:/\b(asynchronous|async|workers?|jobs?|queues?|queued|claimed|scheduled|scheduler)\b/i.test(text)||/\bbackground\s+(work|tasks?|process(?:es|ing)?)\b/i.test(text),
});
function behaviorIntent(task:string){
 // Scope this advice to a requested behavioral operation, not a feature name in
 // explanatory text. Ambiguous mixed presentation requests abstain: query their
 // lifecycle subtask separately rather than infer intent from ambient workers.
 const main=task.trim().replace(/^(?:(?:please|can you|could you|i want to|i need to|help me)\s+)+/i,'').replace(/^task:\s*/i,'');
 const operation=/^(implement|build|add|enable|disable|support|enforce|cancel|deactivate|terminate|suppress|persist|prevent|fix|repair|validate|test|make|set|investigate|diagnose|debug|refactor)\b/i.test(main);
 const policyChange=/^(chang\w*|updat\w*|modif\w*)\b[\s\S]{0,100}\b(policy|logic|behavior|state|status|effective|immediate|period.end)\b/i.test(main);
 if(!operation&&!policyChange)return false;
 const presentation=/\b(buttons?|dialogs?|modals?|screens?|pages?|components?|accessibility|responsive|layout|guides?|tutorials?|colou?rs?|fonts?|typography|spacing|styling|styles?|css|wording|copywriting|icons?|text|labels?)\b/i.test(task);
 const documentation=/\b(document(?:ation)?|docs|readme|comments?)\b/i.test(main.split(/[.!?;]/,1)[0]??main);
 return !presentation&&!documentation;
}
function applicable(condition:string,context:string,terms:Set<string>){
 const needed=facets(condition),observed=facets(context);
 if(needed.lifecycle&&needed.asynchronous)return observed.lifecycle&&observed.asynchronous;
 const tokens=[...words(condition)];return tokens.length>=2&&tokens.filter(w=>terms.has(w)).length>=Math.max(2,Math.ceil(tokens.length*.6));
}
function graphNode(n:any){
 const d=n.data,summary:any={};
 const keys=['learning_id','version','status','lesson','claim','kind','uncertainty','candidate_lesson','task','before_revision','after_revision','resource','revision','content_hash','exit_status','report_id','snapshot','thread_ids','scope','applicability'];
 for(const k of keys)if(d[k]!==undefined)summary[k]=typeof d[k]==='string'?d[k].slice(0,1500):d[k];
 if(n.type==='Validation')summary.checks=(d.results??[]).slice(0,16).map((r:any)=>({id:String(r.id).slice(0,180),status:r.status}));
 return {id:n.id,type:n.type,record_origin:n.record_origin,source_refs:n.source_refs,data:summary};
}
export class RetrievalService {
 constructor(private store:IngestionService,private config:Config){}
 private graph(){const g=this.store.snapshot();return {nodes:g.nodes.map((r:any)=>({...r.n.properties,type:r.n.labels[0],data:JSON.parse(r.n.properties.data??'{}')})),edges:g.edges.map((r:any)=>({from:r.from,to:r.to,relationship:r.r.type,...r.r.properties}))};}
 private compatible(repository:string,revision:string,learning:any):boolean {
  try {
   const git=(args:string[])=>execFileSync('git',args,{cwd:repository,encoding:'utf8',timeout:5000,stdio:['ignore','pipe','ignore']}).trim();
   if(git(['rev-parse',`${revision}^{commit}`])!==revision)return false;
   const corrected=learning.data.correction_evidence?.after_revision;if(!corrected)return false;
   // Conservative: any executable/config change requires renewed validation. Documentation/test-only changes do not.
   const relevant=(paths:string)=>paths.split('\n').filter(Boolean).some(p=>!(/^(docs|tests)\//.test(p)||/\.md$/.test(p)));
   if(relevant(git(['diff','--name-only',corrected,revision,'--'])))return false;
   if(relevant(git(['diff','--name-only',revision,'--'])))return false;
   if(relevant(git(['ls-files','--others','--exclude-standard'])))return false;
   return true;
  } catch{return false;}
 }
 retrieve(value:unknown){
  const parsed=retrieveInput.safeParse(value);if(!parsed.success)throw new IngestError('INVALID_SCHEMA','Invalid get_relevant_experience input');const input=parsed.data;
  const project=this.config.projects[input.project_id];if(!project)throw new IngestError('DISALLOWED_SCOPE','Project is not configured');
  if(input.session_id&&this.store.session(input.session_id).project_id!==input.project_id)throw new IngestError('DISALLOWED_SCOPE','Session project mismatch');
  const key=hash(['retrieve',input.project_id,input.request_id??randomUUID()]),fingerprint=hash(input),prior=this.store.operation(key,fingerprint);if(prior)return retrievalResult.parse(prior);
  const retrieval_id=key,session_id=input.session_id??`retrieval-${key.slice(0,24)}`;
  const graph=this.graph();const latest=new Map<string,any>();for(const n of graph.nodes.filter(n=>n.type==='Learning'&&n.project_id===input.project_id)){if((latest.get(n.data.learning_id)?.data.version??0)<n.data.version)latest.set(n.data.learning_id,n);}
  const context=[input.task,...input.context_hints].join(' '),terms=words(context);const candidates:any[]=[];let incompatible=0;
  for(const n of latest.values()){
   if(n.data.status!=='validated')continue;
   const matched=n.data.applicability.filter((condition:string)=>(!(facets(condition).lifecycle&&facets(condition).asynchronous)||behaviorIntent(input.task))&&applicable(condition,context,terms));
   if(!matched.length)continue;
   if(!this.compatible(project.repository,input.repository_revision,n)){incompatible++;continue;}
   for(const ref of n.source_refs)this.store.readEvidence(input.project_id,ref);
   candidates.push({node:n,item:{learning_id:n.data.learning_id,version:n.data.version,status:'validated' as const,lesson:n.data.lesson,recommended_actions:n.data.recommended_actions,matched_conditions:matched,unresolved_assumptions:[...n.data.limitations,...n.data.missing_evidence,'New task dependencies and business policy require independent inspection'],validation_summary:`${n.data.evaluations.length} trusted runner reports; source behavior only, not new task correctness`,evidence_refs:n.source_refs}});
  }
  candidates.sort((a,b)=>b.item.matched_conditions.length-a.item.matched_conditions.length||a.item.learning_id.localeCompare(b.item.learning_id));
  const output={retrieval_id,session_id,lessons:[] as any[],abstention_reason:null as string|null,omitted:0,token_budget:input.token_budget};
  for(const c of candidates){const trial={...output,lessons:[...output.lessons,c.item]};if(output.lessons.length<input.max_items&&tokenCount(trial)<=input.token_budget-40)output.lessons.push(c.item);else output.omitted++;}
  if(!output.lessons.length)output.abstention_reason=incompatible?'Relevant learning requires compatibility revalidation':candidates.length?'Applicable evidence exceeds response budget':'No validated learning matches structured applicability';
  const result=retrievalResult.parse(output);
  // Durable agent-reported task context supports later attachment of the actual CLI log.
  if(!this.graph().nodes.some(n=>n.id===nodeId(input.project_id,session_id,`task-${key}`)))this.store.ingest({project_id:input.project_id,repository:project.repository,session_id,request_id:`audit-${key}`,session_log:{format:'normalized',content:JSON.stringify({schema_version:1,event_id:`task-${key}`,project_id:input.project_id,session_id,event_type:'task',occurred_at:null,received_at:new Date().toISOString(),source_ref:'retrieval-input',record_origin:'agent_reported',correlation_ids:[],payload:{data:{task:input.task,repository_revision:input.repository_revision,context_hints:input.context_hints,artifact_hints:input.artifact_hints,retrieval_id,advice_followed:'unknown'},links:[]}})}});
  const task=this.graph().nodes.find(n=>n.id===nodeId(input.project_id,session_id,`task-${key}`))!;
  const edges=output.lessons.map(item=>({from:task.id,to:latest.get(item.learning_id).id,relationship:'RETRIEVED',properties:{source_refs:task.source_refs,record_origin:'observed'}}));
  return retrievalResult.parse(this.store.commitOperation({key,fingerprint,nodes:[],edges,result}));
 }
 explain(value:unknown){
  const parsed=explainInput.safeParse(value);if(!parsed.success)throw new IngestError('INVALID_SCHEMA','Invalid explain_learning input');const input=parsed.data;
  const graph=this.graph(),history=graph.nodes.filter(n=>n.type==='Learning'&&n.data.learning_id===input.learning_id).sort((a,b)=>a.data.version-b.data.version);
  const latest=history.at(-1),selected=input.version?history.find(n=>n.data.version===input.version):latest;if(!selected)throw new IngestError('MISSING_RESOURCE','Learning version not found');
  const index=new Map(graph.nodes.filter(n=>n.project_id===selected.project_id).map(n=>[n.id,n]));const chosen=new Set<string>([selected.id]);const edges:any[]=[];let frontier=[selected.id],truncated=false,bytes=Buffer.byteLength(JSON.stringify(graphNode(selected)));
  const priority:Record<string,number>={DERIVED_FROM:1,VALIDATED_BY:2,RESOLVES:3,HAS_TASK:4,HAS_ACTION:5,PRODUCED:6,APPLIES_TO:7,HAS_CONTEXT:8};
  // Traverse evidence relationships in either direction, preserving actual edge direction.
  for(let depth=0;depth<5&&frontier.length;depth++){
   const next:string[]=[];
   for(const id of frontier)for(const e of graph.edges.filter(e=>e.from===id||e.to===id).sort((a,b)=>(priority[a.relationship]??20)-(priority[b.relationship]??20))){
    if(!index.has(e.from)||!index.has(e.to)||['RETRIEVED','SUPERSEDES','NEXT'].includes(e.relationship)||edges.some(x=>x.id===e.id))continue;
    if(index.get(id)?.type==='Session'&&e.relationship==='HAS_ACTION')continue;
    const other=e.from===id?e.to:e.from;const n=index.get(other)!;const size=(chosen.has(other)?0:Buffer.byteLength(JSON.stringify(graphNode(n))))+Buffer.byteLength(JSON.stringify(e));
    if(chosen.size>=24||edges.length>=40||bytes+size>14000){truncated=true;continue;}
    for(const ref of [...n.source_refs,...e.source_refs])this.store.readEvidence(selected.project_id,ref);
    edges.push(e);bytes+=size;if(!chosen.has(other)){chosen.add(other);next.push(other);}
   }frontier=next;
  }
  const nodes=[...chosen].map(id=>index.get(id)!);const types=new Set(nodes.map(n=>n.type));
  const pick=(n:any)=>({id:n.id,type:n.type,record_origin:n.record_origin,source_refs:n.source_refs,data:n.data});
  return explanationResult.parse({learning_id:input.learning_id,selected_version:selected.data.version,current_status:latest.data.status,selected:pick(selected),history:history.slice(-24).map(n=>({version:n.data.version,status:n.data.status,version_id:n.id,contradictions:n.data.contradictions,reason:n.data.reason})),source_sessions:[...new Set(nodes.map(n=>n.data.session_id??n.session_id).filter(Boolean))],graph:{nodes:nodes.map(graphNode),edges},truncated:truncated||history.length>24,missing_path:['Task','Action','Outcome','Finding','Validation','Learning'].filter(t=>!types.has(t))});
 }
}
