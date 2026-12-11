import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { inputSchema, outputSchema, IngestError } from './ingestion/contracts.js';
import { IngestionService } from './ingestion/service.js';
import { environmentConfig } from './ingestion/config.js';
import { LearningService, type RunnerPolicy } from './learning/service.js';
import { analyzeInput, recordInput, analysisResult, recordResult } from './learning/contracts.js';
import { OpenAIProvider } from './providers/openai.js';
import { z } from 'zod';
import { RetrievalService } from './retrieval/service.js';
import { retrieveInput, explainInput, retrievalResult, explanationResult } from './retrieval/contracts.js';
const config=environmentConfig();
const service=new IngestionService(config);
const learning=new LearningService(service,{structured:async (input,schema,jsonSchema)=>new OpenAIProvider({apiKey:process.env.OPENAI_API_KEY??process.env.openai_key??'',model:process.env.OPENAI_MODEL??'gpt-4.1-mini',maxOutputTokens:4096}).structured(input,schema,jsonSchema)},JSON.parse(process.env.TRACEMIND_RUNNER_POLICIES??'[]') as RunnerPolicy[],config.secrets);
const retrieval=new RetrievalService(service,config);
// Optional dashboard shares this process and the same single-writer application store.
if(process.env.TRACEMIND_HTTP_PORT){
  const {DashboardService}=await import('./dashboard/service.js');
  const {dashboardServer}=await import('./dashboard/http.js');
  const port=Number(process.env.TRACEMIND_HTTP_PORT);
  if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid TRACEMIND_HTTP_PORT');
  dashboardServer(new DashboardService(service,config,retrieval),Object.keys(config.projects)).listen(port,'127.0.0.1');
}
const server=new McpServer({name:'tracemind',version:'0.3.0'});
server.registerTool('ingest_session',{description:'Import a permitted completed Codex CLI or normalized session and linked evidence. Does not certify correctness.',inputSchema:inputSchema,outputSchema,annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:false}},async (input:unknown)=>{
  try{const result=service.ingest(input);return {content:[{type:'text' as const,text:JSON.stringify(result)}],structuredContent:{...result}};}
  catch(e){const error=e instanceof IngestError?e.toJSON():{code:'STORAGE_UNAVAILABLE',message:'Ingestion failed; inspect local configuration and retry',retryable:true};return {isError:true,content:[{type:'text' as const,text:JSON.stringify({error})}],structuredContent:{error}};}
});
for(const [name,inputSchema,resultSchema,execute] of [
  ['analyze_session',analyzeInput,analysisResult,(input:unknown)=>learning.analyze(input)],
  ['record_learning',recordInput,recordResult,(input:unknown)=>learning.record(input)],
  ['get_relevant_experience',retrieveInput,retrievalResult,(input:unknown)=>retrieval.retrieve(input)],
  ['explain_learning',explainInput,explanationResult,(input:unknown)=>retrieval.explain(input)],
] as const)server.registerTool(name,{description:({analyze_session:'Analyze bounded imported evidence with configured provider; findings remain provisional.',record_learning:'Record versioned lessons; only trusted runner evidence permits promotion.',get_relevant_experience:'Retrieve project-scoped validated compatible experience and audit task context before implementation.',explain_learning:'Explain a selected learning version, lifecycle history and bounded directed provenance without provider calls.'})[name],inputSchema,outputSchema:z.object({result:resultSchema.optional(),error:z.object({code:z.string(),message:z.string(),retryable:z.boolean()}).optional()}).strict(),annotations:{readOnlyHint:name==='explain_learning',destructiveHint:false,idempotentHint:name!=='get_relevant_experience',openWorldHint:false}},async (input:unknown)=>{
  try{const result=await execute(input);return {content:[{type:'text' as const,text:JSON.stringify({result})}],structuredContent:{result}};}
  catch(e){const error=e instanceof IngestError?e.toJSON():{code:'STORAGE_UNAVAILABLE',message:'Operation failed; inspect configuration and retry',retryable:true};return {isError:true,content:[{type:'text' as const,text:JSON.stringify({error})}],structuredContent:{error}};}
});
await server.connect(new StdioServerTransport());
