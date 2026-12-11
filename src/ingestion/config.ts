import { IngestError } from './contracts.js';
import type { Config } from './service.js';
export function environmentConfig():Config {
  const projects=process.env.TRACEMIND_PROJECTS,store=process.env.TRACEMIND_STORE;
  if(!projects||!store)throw new IngestError('INVALID_SCHEMA','Set TRACEMIND_PROJECTS JSON and TRACEMIND_STORE explicitly');
  try{return {store,projects:JSON.parse(projects),secrets:Object.entries(process.env).filter(([k,v])=>/(key|token|secret|password)/i.test(k)&&v).map(([,v])=>v!)};}catch{throw new IngestError('INVALID_SCHEMA','Invalid project configuration JSON');}
}
