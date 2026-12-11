import { z } from 'zod';
import { eventSchema, hash, idSchema, IngestError, type Event, type Input } from './contracts.js';
export interface Rejection { source_ref:string; code:string; record:unknown }
export interface Parsed { session_id:string; thread_id:string|null; events:Event[]; rejected:Rejection[]; coverage:Record<string,unknown> }
export function parseLog(text:string, format:Input['session_log']['format'], project:string, requested:string|undefined, source:string, now:string):Parsed {
  const lines=text.split('\n');
  const parsed=lines.map((line,index)=>({line,index:index+1})).filter(r=>r.line.trim()).map(({line,index})=>{try{return {index,value:JSON.parse(line),invalid:false};}catch{return {index,value:line,invalid:true};}});
  const threads=parsed.filter(r=>!r.invalid&&r.value?.type==='thread.started').map(r=>r.value.thread_id);
  if (threads.some(t=>!idSchema.safeParse(t).success) || new Set(threads).size>1) throw new IngestError('INVALID_SCHEMA','Expected at most one valid CLI thread identity');
  const normalizedSessions=format==='normalized'?parsed.filter(r=>!r.invalid).map(r=>r.value?.session_id).filter(Boolean):[];
  const session=requested??threads[0]??normalizedSessions[0];
  if (!idSchema.safeParse(session).success) throw new IngestError('INVALID_SCHEMA','session_id required when source has no identity');
  const events:Event[]=[], rejected:Rejection[]=[]; const unsupported:Record<string,number>=Object.create(null);
  const add=(event_id:string,event_type:Event['event_type'],data:Record<string,unknown>,source_ref:string,origin:Event['record_origin']='observed',links:Event['payload']['links']=[],correlation_ids:string[]=[])=>events.push({schema_version:1,event_id,project_id:project,session_id:session,event_type,occurred_at:null,received_at:now,source_ref,record_origin:origin,correlation_ids,payload:{data,links}});
  for (const row of parsed) {
    const ref=`${source}#L${row.index}`; const value=row.value;
    if (row.invalid) {rejected.push({source_ref:ref,code:'MALFORMED_JSON',record:value});continue;}
    if (format==='normalized') {
      const result=eventSchema.safeParse(value);
      if (!result.success || result.data.project_id!==project || result.data.session_id!==session) {rejected.push({source_ref:ref,code:'INVALID_SCHEMA',record:value});continue;}
      // Original supplied source_ref remains a claim; the verified envelope source is retained too.
      const supplied=result.data.source_ref;
      result.data.payload.data={...result.data.payload.data, supplied_source_ref:supplied}; result.data.source_ref=ref;
      for(const link of result.data.payload.links)link.evidence_refs=link.evidence_refs.map(r=>r===supplied?ref:r);
      events.push(result.data); continue;
    }
    if (!value || typeof value.type!=='string') {rejected.push({source_ref:ref,code:'INVALID_SCHEMA',record:value});continue;}
    const key=`cli:${row.index}`;
    if (value.type==='thread.started') add(key,'context',{thread_id:value.thread_id, adapter:'codex-cli/v1'},ref);
    else if (value.type==='turn.started') add(key,'observation',{kind:'turn.started'},ref);
    else if (value.type==='turn.completed' || value.type==='turn.failed' || value.type==='error') add(key,'outcome',{...value},ref);
    else if (['item.started','item.updated','item.completed'].includes(value.type)) {
      const item=value.item;
      if (!item || typeof item.type!=='string' || typeof item.id!=='string') {rejected.push({source_ref:ref,code:'INVALID_SCHEMA',record:value});continue;}
      if (['mcp_tool_call','command_execution','web_search','file_change'].includes(item.type)) {
        const action=key+':action';
        const links:Event['payload']['links']=[{relationship:'INVOKES',target_event_id:key,target_type:'ToolCall',evidence_refs:[ref],record_origin:'observed'}];
        add(action,'action',{kind:item.type,phase:value.type,source_line:row.index},ref,'observed',links,[item.id]);
        add(key,'tool_call',{...item,phase:value.type},ref,'observed',[],[item.id]);
      } else if (item.type==='agent_message') add(key,'observation',{text:item.text,kind:item.type},ref,'agent_reported',[],[item.id]);
      else unsupported[item.type]=(unsupported[item.type]??0)+1;
    } else unsupported[value.type]=(unsupported[value.type]??0)+1;
  }
  return {session_id:session,thread_id:threads[0]??null,events,rejected,coverage:{adapter:format==='codex-cli'?'codex-cli/v1':'normalized/v1', ordering:'file order only',timestamps:format==='codex-cli'?'not provided; occurred_at is null':'supplied by source',objective:events.some(e=>e.event_type==='task')?'supplied':'missing; link task evidence separately',private_reasoning:'not captured or inferred',unsupported, source_records:parsed.length, observed_event_types:[...new Set(events.map(e=>e.event_type))], code_changes:'Only explicit file_change tool records; no implicit repository diff', validation:'Linked reports are imported evidence, not a correctness certification'}};
}
export const reportSchema=z.object({schema_version:z.literal(1),runner:z.string().min(1),report_id:idSchema,command_id:z.string().min(1),command:z.array(z.string()),repository:z.string(),snapshot:z.object({tree_hash:z.string().min(1),revision:z.string().min(1)}).passthrough(),snapshot_after:z.object({tree_hash:z.string().min(1),revision:z.string().min(1)}).passthrough(),tree_unchanged:z.boolean(),created_at:z.iso.datetime(),environment:z.record(z.string(),z.unknown()),exit_status:z.number().int(),results:z.array(z.object({id:z.string(),status:z.string()}).passthrough())}).passthrough();
export function evidenceEvents(kind:Input['supporting_evidence'][number]['kind'],content:string,path:string,ref:string,project:string,session:string,now:string):Event[] {
  const base={schema_version:1 as const,project_id:project,session_id:session,occurred_at:null,received_at:now,source_ref:ref,record_origin:'imported' as const,correlation_ids:[]};
  if (kind==='validation') {
    const result=reportSchema.safeParse(JSON.parse(content));
    if(!result.success) throw new IngestError('INVALID_SCHEMA','Invalid revision-bound validation report');
    const r=result.data;const key=`report:${r.report_id}`;
    return [
      {...base,event_id:key,event_type:'validation',occurred_at:r.created_at,payload:{data:{...r,verification:'imported runner report; not independently certified'},links:[{relationship:'HAS_CONTEXT',target_event_id:key+':context',target_type:'Context',evidence_refs:[ref],record_origin:'imported'}]}},
      {...base,event_id:key+':context',event_type:'context',payload:{data:{repository:r.repository,snapshot:r.snapshot,snapshot_after:r.snapshot_after,environment:r.environment},links:[]}},
      {...base,event_id:key+':artifact',event_type:'artifact',payload:{data:{resource:r.repository,revision:r.snapshot.revision,content_hash:r.snapshot.tree_hash},links:[]}},
      {...base,event_id:key+':outcome',event_type:'outcome',payload:{data:{status:r.status??'unknown',exit_status:r.exit_status,claim_origin:'imported_report'},links:[{relationship:'VALIDATED_BY',target_event_id:key,target_type:'Validation',evidence_refs:[ref],record_origin:'imported'}]}},
    ];
  }
  return [{...base,event_id:`evidence:${kind}:${hash(path)}`,event_type:kind,payload:{data:kind==='artifact'?{resource:path,content_hash:hash(content),content}:{content},links:[]}}];
}
