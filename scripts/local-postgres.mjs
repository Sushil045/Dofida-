import EmbeddedPostgres from 'embedded-postgres';
import {Client} from 'pg';
import {mkdir,readFile,writeFile,access} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import path from 'node:path';

const root=process.cwd(),local=path.join(root,'.local');await mkdir(local,{recursive:true});
let credentials;
try{credentials=JSON.parse(await readFile(path.join(local,'database.json'),'utf8'));}
catch{credentials={admin:randomBytes(24).toString('hex'),api:randomBytes(24).toString('hex'),worker:randomBytes(24).toString('hex'),secret:randomBytes(32).toString('hex'),envelope:randomBytes(32).toString('hex')};await writeFile(path.join(local,'database.json'),JSON.stringify(credentials),{mode:0o600});}
const port=Number(process.env.LOCAL_PG_PORT??55432);
const cluster=new EmbeddedPostgres({databaseDir:path.join(local,'postgres'),user:'postgres',password:credentials.admin,port,persistent:true,autoRehydrateSymlinks:true,onLog:()=>{},onError:()=>{}});
try{await access(path.join(local,'postgres','PG_VERSION'));}catch{await cluster.initialise();}
await cluster.start();
const client=new Client({host:'127.0.0.1',port,user:'postgres',password:credentials.admin,database:'postgres'});await client.connect();
for(const name of ['studio','studio_test'])if(!(await client.query('SELECT 1 FROM pg_database WHERE datname=$1',[name])).rowCount)await client.query(`CREATE DATABASE ${name}`);
for(const role of ['studio_api','studio_worker']){
  if(!(await client.query('SELECT 1 FROM pg_roles WHERE rolname=$1',[role])).rowCount)await client.query(`CREATE ROLE ${role} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`);
  const password=role==='studio_api'?credentials.api:credentials.worker;
  await client.query(`ALTER ROLE ${role} PASSWORD '${password}'`);
}
await client.end();
const url=(user,password,database)=>`postgresql://${user}:${password}@127.0.0.1:${port}/${database}`;
try{await access(path.join(root,'.env'));console.log('.env already exists; left unchanged. Local connection settings remain in .local/database.json.');}
catch{await writeFile(path.join(root,'.env'),`NODE_ENV=development\nHOST=127.0.0.1\nPORT=4100\nDATABASE_URL=${url('studio_api',credentials.api,'studio')}\nWORKER_DATABASE_URL=${url('studio_worker',credentials.worker,'studio')}\nMIGRATION_DATABASE_URL=${url('postgres',credentials.admin,'studio')}\nTOKEN_SECRET=${credentials.secret}\nENVELOPE_KEY=${credentials.envelope}\nPUBLIC_ORIGIN=http://127.0.0.1:4100\nMAIL_TRANSPORT=local\nSTORAGE_MODE=local\n`,{mode:0o600});}
console.log(`Local PostgreSQL ready on 127.0.0.1:${port}. Credentials saved only in ignored local files.`);
let stopping=false;const stop=async()=>{if(stopping)return;stopping=true;await cluster.stop();process.exit(0);};process.on('SIGINT',stop);process.on('SIGTERM',stop);
setInterval(()=>{},60000);
