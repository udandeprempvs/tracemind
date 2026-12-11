import { readFileSync } from 'node:fs';
import { IngestionService } from './service.js';
import { environmentConfig } from './config.js';
import { IngestError } from './contracts.js';
try {
  const service=new IngestionService(environmentConfig());
  const path=process.argv[2];
  console.log(JSON.stringify(path?service.ingest(JSON.parse(readFileSync(path,'utf8'))):{projection_status:'complete',replayed:true},null,2));
}catch(e){console.error(JSON.stringify({error:e instanceof IngestError?e.toJSON():{code:'INVALID_SCHEMA',message:'Invalid request or unavailable local storage',retryable:false}}));process.exitCode=1;}
