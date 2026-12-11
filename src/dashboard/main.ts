import { resolve } from 'node:path';
import { IngestionService } from '../ingestion/service.js';
import { environmentConfig } from '../ingestion/config.js';
import { DashboardService } from './service.js';
import { dashboardServer } from './http.js';
import { demoConfig, packageRoot } from './demo.js';
let config;
if(process.argv.includes('--demo')) {
  config=demoConfig();
} else config=environmentConfig();
const port=Number(process.env.TRACEMIND_HTTP_PORT??4310);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid TRACEMIND_HTTP_PORT');
const service=new IngestionService(config);
const server=dashboardServer(new DashboardService(service,config),Object.keys(config.projects),resolve(packageRoot,'dist/dashboard'));
server.listen(port,'127.0.0.1',()=>console.log(`TraceMind evidence dashboard: http://127.0.0.1:${port}`));
