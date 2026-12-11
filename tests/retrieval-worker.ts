import { IngestionService } from '../src/ingestion/service.js';
import { RetrievalService } from '../src/retrieval/service.js';
const {config,method,input}=JSON.parse(process.argv[2]!);
const store=new IngestionService(config),service=new RetrievalService(store,config);
try{console.log(JSON.stringify(method==='explain'?service.explain(input):method==='ingest'?store.ingest(input):service.retrieve(input)));}catch(e:any){console.log(JSON.stringify({error:{code:e.code,message:e.message}}));process.exitCode=1;}
