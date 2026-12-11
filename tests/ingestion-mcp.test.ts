import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
test('product MCP exposes strict ingest_session and structured service errors',async()=>{
 const root=mkdtempSync(join(tmpdir(),'ingest-mcp-'));
 const client=new Client({name:'ingest-test',version:'1'});
 const transport=new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('../src/server.js',import.meta.url))],env:{TRACEMIND_STORE:join(root,'store'),TRACEMIND_PROJECTS:JSON.stringify({demo:{repository:root,allowed_roots:[root]}})}});
 try {
  await client.connect(transport);const list=await client.listTools();assert.deepEqual(list.tools.map(t=>t.name),['ingest_session','analyze_session','record_learning','get_relevant_experience','explain_learning']);assert.equal(list.tools[0]!.inputSchema.additionalProperties,false);
  const input={project_id:'demo',repository:root,session_id:'minimal',request_id:'minimal',session_log:{format:'normalized',content:''}};
  const minimal=await client.callTool({name:'ingest_session',arguments:input});assert.equal(minimal.isError,undefined);assert.equal((minimal.structuredContent as any)?.session_id,'minimal');
  const log=await client.callTool({name:'ingest_session',arguments:{...input,request_id:'attach',session_log:{format:'codex-cli',content:'{"type":"thread.started","thread_id":"actual-thread"}\n{"type":"turn.completed","usage":{"input_tokens":10}}'}}});assert.equal((log.structuredContent as any)?.imported,2);
  const error=await client.callTool({name:'ingest_session',arguments:{...input,project_id:'forbidden'}});assert.equal(error.isError,true);assert.equal(((error.structuredContent as any)?.error as any).code,'DISALLOWED_SCOPE');
  const strict=await client.callTool({name:'ingest_session',arguments:{...input,extra:true}});assert.equal(strict.isError,true);
 } finally {await client.close();}
});
