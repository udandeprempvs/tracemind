import { readFileSync } from 'node:fs';
import { IngestionService } from '../src/ingestion/service.js';
const file=process.argv[2]!;
const {config,input,crash}=JSON.parse(readFileSync(file,'utf8'));
try {
  const service=new IngestionService(config);
  const summary=input?service.ingest(input,crash?{afterJournal:()=>process.exit(73)}:{}):null;
  console.log(JSON.stringify({summary,snapshot:service.snapshot()}));
}catch(e){console.log(JSON.stringify({error: e instanceof Error && 'toJSON' in e?(e as any).toJSON():String(e)}));process.exitCode=1;}
