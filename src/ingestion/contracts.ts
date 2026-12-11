import { z } from 'zod';
import { createHash } from 'node:crypto';
export const VERSION = 1;
export const originSchema = z.enum(['observed', 'agent_reported', 'imported', 'inferred', 'human_confirmed']);
export const nodeTypes = ['Session','Task','Action','ToolCall','Decision','Observation','Artifact','Constraint','Outcome','Finding','Learning','Validation','Context'] as const;
export const relations: Record<string, readonly string[]> = {
  HAS_TASK:['Session:Task'], HAS_ACTION:['Session:Action'], NEXT:['Action:Action'], INVOKES:['Action:ToolCall'],
  READ:['Action:Artifact'], MODIFIED:['Action:Artifact'], PRODUCED:['Action:Observation','Action:Outcome','Action:Artifact','Action:Decision','ToolCall:Observation','ToolCall:Outcome','ToolCall:Artifact','ToolCall:Decision'],
  DEPENDS_ON:['Artifact:Artifact'], DERIVED_FROM:['Finding:Observation','Finding:Outcome','Finding:Action','Finding:Artifact','Finding:Decision','Learning:Finding','Observation:Artifact','Decision:Observation'],
  VIOLATES:['Finding:Constraint'], RESOLVES:['Action:Finding'], VALIDATED_BY:['Learning:Validation','Finding:Validation','Outcome:Validation'],
  APPLIES_TO:['Learning:Context','Constraint:Context'], HAS_CONTEXT:['Session:Context','Task:Context','Validation:Context'], RETRIEVED:['Task:Learning'], SUPERSEDES:['Learning:Learning'],
};
export const idSchema = z.string().min(1).max(200).regex(/^[a-zA-Z0-9_.:@/-]+$/);
export const utc = z.iso.datetime();
export const linkSchema = z.object({ relationship:z.string(), target_event_id:idSchema, target_type:z.enum(nodeTypes), evidence_refs:z.array(z.string().min(1)).min(1), record_origin:originSchema, extraction_version:z.string().min(1).optional(), uncertainty:z.number().min(0).max(1).optional(), validation_event_id:idSchema.optional() }).strict();
export const eventSchema = z.object({
  schema_version:z.literal(VERSION), event_id:idSchema, project_id:idSchema, session_id:idSchema,
  event_type:z.enum(['task','action','tool_call','decision','observation','artifact','constraint','outcome','validation','context']),
  occurred_at:utc.nullable(), received_at:utc, source_ref:z.string().min(1), record_origin:originSchema,
  correlation_ids:z.array(z.string()), payload:z.object({ data:z.record(z.string(),z.unknown()), links:z.array(linkSchema).default([]) }).strict(),
}).strict();
export type Event = z.infer<typeof eventSchema>;
export const typeOf = (e: Event): typeof nodeTypes[number] => ({task:'Task',action:'Action',tool_call:'ToolCall',decision:'Decision',observation:'Observation',artifact:'Artifact',constraint:'Constraint',outcome:'Outcome',validation:'Validation',context:'Context'} as const)[e.event_type];
export const inputSchema = z.object({ project_id:idSchema, repository:z.string().min(1), session_id:idSchema.optional(), request_id:idSchema,
  session_log:z.union([z.object({ path:z.string().min(1), format:z.enum(['codex-cli','normalized']) }).strict(),z.object({ content:z.string().max(16_000_000), format:z.enum(['codex-cli','normalized']) }).strict()]),
  supporting_evidence:z.array(z.object({ path:z.string().min(1), kind:z.enum(['validation','artifact','task','context']) }).strict()).max(32).default([]),
}).strict();
export type Input = z.infer<typeof inputSchema>;
export class IngestError extends Error {
  constructor(public code:string, message:string, public retryable=false) { super(message); }
  toJSON() { return {code:this.code,message:this.message,retryable:this.retryable}; }
}
export function canonical(value:unknown):string {
  if (Array.isArray(value)) return '['+value.map(canonical).join(',')+']';
  if (value && typeof value==='object') return '{'+Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+canonical(v)).join(',')+'}';
  return JSON.stringify(value);
}
export const hash = (value:unknown) => createHash('sha256').update(canonical(value)).digest('hex');
export const nodeId = (project:string,session:string,event:string) => hash([project,session,event]);
export function validateEvent(e:Event) {
  const type = typeOf(e);
  if (type==='Artifact' && (typeof e.payload.data.resource!=='string' || !(typeof e.payload.data.revision==='string' || typeof e.payload.data.content_hash==='string'))) throw new IngestError('INVALID_SCHEMA','Artifact requires resource and revision or content_hash');
  if (e.record_origin==='inferred' && (typeof e.payload.data.extraction_version!=='string' || typeof e.payload.data.uncertainty!=='number' || e.payload.data.uncertainty<0 || e.payload.data.uncertainty>1)) throw new IngestError('INVALID_SCHEMA','Inferred node requires extraction version and uncertainty');
  for (const l of e.payload.links) {
    if (!relations[l.relationship]?.includes(`${type}:${l.target_type}`)) throw new IngestError('INVALID_ONTOLOGY','Relationship or endpoints not allowed');
    if (l.record_origin==='inferred' && (l.uncertainty===undefined || !l.extraction_version)) throw new IngestError('INVALID_ONTOLOGY','Inferred edge requires uncertainty and extraction version');
    if (l.relationship==='RESOLVES' && !l.validation_event_id) throw new IngestError('INVALID_ONTOLOGY','RESOLVES requires validation evidence');
  }
}

// Shared fixed-ontology contracts for subsequent analysis/learning services.
export const nodeSchema=z.object({id:idSchema,type:z.enum(nodeTypes),schema_version:z.literal(1),project_id:idSchema,created_at:utc,source_refs:z.array(z.string().min(1)).min(1),record_origin:originSchema,layer:z.enum(['execution','learning']),data:z.record(z.string(),z.unknown())}).strict();
export const edgeSchema=z.object({relationship:z.string(),from_type:z.enum(nodeTypes),to_type:z.enum(nodeTypes),source_refs:z.array(z.string().min(1)).min(1),record_origin:originSchema,extraction_version:z.string().min(1).optional(),uncertainty:z.number().min(0).max(1).optional(),validation_id:idSchema.optional()}).strict().superRefine((e,ctx)=>{
  if(!relations[e.relationship]?.includes(`${e.from_type}:${e.to_type}`))ctx.addIssue({code:'custom',message:'Invalid relationship endpoints'});
  if(e.record_origin==='inferred'&&(!e.extraction_version||e.uncertainty===undefined))ctx.addIssue({code:'custom',message:'Inference metadata required'});
  if(e.relationship==='RESOLVES'&&!e.validation_id)ctx.addIssue({code:'custom',message:'Validation required for confirmed resolution'});
});
export const summarySchema=z.object({session_id:idSchema,imported:z.number().int().nonnegative(),duplicates:z.number().int().nonnegative(),rejected:z.number().int().nonnegative(),conflicts:z.number().int().nonnegative(),coverage:z.record(z.string(),z.unknown()),unresolved_references:z.array(z.string()),projection_status:z.enum(['complete','pending'])}).strict();
export const errorSchema=z.object({code:z.string(),message:z.string(),retryable:z.boolean()}).strict();
// MCP requires an object at the schema root. Runtime validation enforces exactly
// one complete success shape or one error shape, including for local consumers.
export const outputSchema=z.object({...summarySchema.partial().shape,error:errorSchema.optional()}).strict().superRefine((value,ctx)=>{
  const result=value.error?z.object({error:errorSchema}).strict().safeParse(value):summarySchema.safeParse(value);
  if(!result.success)ctx.addIssue({code:'custom',message:'Expected complete import summary or error'});
});
