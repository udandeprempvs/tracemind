import { test } from 'node:test';
import assert from 'node:assert/strict';
import { traceMetrics } from '../src/orchestration/evaluation-metrics.js';
test('evaluation metrics preserve incomplete/failed runs, count completed calls once, and require real pre-edit memory use',()=>{
 const row=(type:string,item?:any)=>({type,...(item?{item}: {})});
 const call={type:'mcp_tool_call',tool:'get_relevant_experience',status:'completed',result:{structured_content:{result:{lessons:[{learning_id:'lesson',status:'validated'}],retrieval_id:'r'}}}};
 const lines=[row('item.started',call),row('item.completed',call),row('item.completed',{type:'mcp_tool_call',tool:'explain_learning',status:'completed',result:{structured_content:{result:{learning_id:'lesson',current_status:'validated'}}}}),row('item.started',{type:'file_change'}),row('item.completed',{type:'file_change'}),{type:'turn.completed',usage:{input_tokens:10,cached_input_tokens:5,output_tokens:7}}];
 const m=traceMetrics(lines.map(x=>JSON.stringify(x)).join('\n'));
 assert.equal(m.tool_calls,3);assert.equal(m.retrieval_before_file_change,true);assert.deepEqual(m.provider_reported_usage,[{input_tokens:10,cached_input_tokens:5,output_tokens:7}]);
 const rejected=JSON.parse(JSON.stringify(lines));rejected[2].item.result={structured_content:{error:{code:'MISSING_RESOURCE'}}};assert.equal(traceMetrics(rejected.map((x:any)=>JSON.stringify(x)).join('\n')).retrieval_before_file_change,false);
 const failed=traceMetrics(JSON.stringify({type:'turn.failed',error:{message:'blocked'}}));assert.equal(failed.completed,false);assert.equal(failed.provider_reported_usage,'unknown');assert.equal(failed.errors.length,1);
 assert.equal(traceMetrics(lines.slice(2).map(x=>JSON.stringify(x)).join('\n')).retrieval_before_file_change,false);
 assert.equal(traceMetrics([row('item.started',{type:'file_change'}),...lines].map(x=>JSON.stringify(x)).join('\n')).retrieval_before_file_change,false);
});
