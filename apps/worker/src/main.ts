import {setTimeout as delay} from 'node:timers/promises';
import {parseConfig} from '../../api/src/platform/config.js';
import {Database} from '../../api/src/platform/database.js';
import {runJob} from '../../api/src/platform/outbox.js';
import {createJobHandler} from './handler.js';
import {rebuildQueue} from './rebuild.js';

if(!process.env.WORKER_DATABASE_URL)throw new Error('WORKER_DATABASE_URL is required');
const config=parseConfig({...process.env,DATABASE_URL:process.env.WORKER_DATABASE_URL},'worker');
const db=new Database(config.databaseUrl,config.databasePoolMax);
try {
  await db.requireRuntimeRole('studio_worker');
} catch (error) {
  await db.close();
  throw error;
}
const handler=createJobHandler(db,config);let stopping=false;
const recoveryHold=process.env.DOFIDA_WORKER_RECOVERY_HOLD==='1';
const workerStatus=recoveryHold?'recovery_hold':'running';
const lanes=[
  {name:'media',types:['media.process','content.publish-media']},
  {name:'mail',types:['mail']},
  {name:'billing',types:['payment.reconcile']},
] as const;
process.on('SIGINT',()=>{stopping=true;});process.on('SIGTERM',()=>{stopping=true;});
console.log(JSON.stringify({level:'info',event:'worker_started',status:workerStatus}));
if(!recoveryHold)console.log(JSON.stringify({level:'info',event:'queue_rebuilt',...await rebuildQueue(db)}));
let heartbeatBusy=false;
async function heartbeat(){
  if(heartbeatBusy||stopping)return;
  heartbeatBusy=true;
  try {
    await db.pool.query(
      `INSERT INTO studio.worker_heartbeats(lane,status)
       SELECT unnest($1::text[]),$2 ON CONFLICT(lane) DO UPDATE SET status=EXCLUDED.status,seen_at=now()`,
      [lanes.map(lane=>lane.name),workerStatus],
    );
  } catch {
    console.error(JSON.stringify({level:'error',event:'worker_heartbeat_unavailable'}));
  } finally {heartbeatBusy=false;}
}
void heartbeat();
const timer=setInterval(()=>void heartbeat(),15000);
timer.unref();
async function work(types: readonly string[]) {
  while(!stopping){
    try {
      if(recoveryHold||!await runJob(db,handler,types))await delay(1000);
    } catch {
      console.error(JSON.stringify({level:'error',event:'worker_database_unavailable'}));
      if(!stopping)await delay(3000);
    }
  }
}
try{await Promise.all(lanes.map(lane=>work(lane.types)));}
finally{clearInterval(timer);await db.close();}
