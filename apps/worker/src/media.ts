import {mkdtemp,readFile,rm,stat,writeFile} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFile,type ExecFileOptions} from 'node:child_process';
import {promisify} from 'node:util';
import sharp from 'sharp';
import {fileTypeFromFile} from 'file-type';
import type {Database,Tx} from '../../api/src/platform/database.js';
import {privateUploadScanLimitMiB,type RuntimeConfig} from '../../api/src/platform/config.js';
import {AppError,ensure} from '../../api/src/platform/errors.js';
import {audit} from '../../api/src/platform/outbox.js';
import {Storage} from '../../../packages/integrations/storage.js';
import {modelLimit,sanitizeModelPreview} from './model-preview.js';

const execute=promisify(execFile);
export interface Scanner{scan(file:string):Promise<'clean'|'infected'>;}
export class ClamScanner implements Scanner{
  constructor(
    private config:RuntimeConfig,
    private run: (command: string, args: string[], options: ExecFileOptions) => Promise<unknown> = execute,
  ){}
  async scan(file:string):Promise<'clean'|'infected'>{
    ensure(this.config.scanCommand,503,'SCANNER_NOT_CONFIGURED','Media scanner is not configured');
    try {
      await this.run(this.config.scanCommand, [
        '--no-summary', '--alert-exceeds-max=yes', '--alert-encrypted=yes',
        `--max-filesize=${privateUploadScanLimitMiB}M`, '--', file,
      ], { timeout: 60_000, maxBuffer: 65536, windowsHide: true, env: childEnv(path.dirname(file)) });
      return 'clean';
    }
    catch(error){
      const result = error as { code?: unknown; stdout?: unknown };
      if (result.code === 1) {
        if (typeof result.stdout === 'string' && /Heuristics\.(Limits\.Exceeded|Encrypted)/.test(result.stdout)) {
          throw new AppError(422,'SCAN_UNVERIFIABLE','The file is encrypted or exceeds a scan limit');
        }
        return 'infected';
      }
      throw new AppError(503,'SCANNER_UNAVAILABLE','Media scanner could not verify the file');
    }
  }
}
function childEnv(temp:string){return {PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:temp,TMP:temp};}
export async function projectTransaction<T>(db:Database,pid:string,fn:(tx:Tx)=>Promise<T>){return db.tx(undefined,async tx=>{await tx.query("SELECT set_config('studio.project_id',$1,true)",[pid]);return fn(tx);},'media_job');}
async function checksum(file:string){const hash=createHash('sha256');for await(const chunk of createReadStream(file))hash.update(chunk);return hash.digest('hex');}
type Run=(command:string,args:string[],options:ExecFileOptions)=>Promise<{stdout:string|Buffer}>;
// run is injectable so tests can simulate hung or failing converters (F10-02).
export async function processAsset(db:Database,storage:Storage,scanner:Scanner,config:RuntimeConfig,job:{projectId:string;assetId:string},run:Run=execute){
  const asset=await projectTransaction(db,job.projectId,async tx=>{
    const row=(await tx.query('SELECT * FROM studio.assets WHERE id=$1 AND project_id=$2 FOR UPDATE',[job.assetId,job.projectId])).rows[0];ensure(row,404,'NOT_FOUND','Asset not found');
    if(['clean','rejected'].includes(row.state))return row;
    ensure(['quarantined','processing','failed'].includes(row.state),409,'UPLOAD_INCOMPLETE','Upload is not ready to process');
    await tx.query("UPDATE studio.assets SET state='processing' WHERE id=$1",[row.id]);return row;
  });
  if(['clean','rejected'].includes(asset.state))return;
  const temp=await mkdtemp(path.join(os.tmpdir(),'studio-media-'));
  try{
    if(asset.kind==='model')ensure(Number(asset.size_bytes)<=modelLimit,422,'MODEL_PREVIEW_LIMIT','Model exceeds the preview size limit');
    ensure(typeof asset.storage_version==='string' && asset.storage_version,409,'STORAGE_VERSION_REQUIRED','The upload must be sealed before processing');
    const input=path.join(temp,'input'),download=await storage.toFile(asset.object_key,input,Number(asset.size_bytes),asset.storage_version);
    ensure(download.size===Number(asset.size_bytes)&&download.checksum===asset.checksum,422,'CHECKSUM_MISMATCH','Uploaded bytes changed');
    if(asset.kind!=='model'){
      const type=await fileTypeFromFile(input);
      ensure(type&&type.mime===asset.mime,422,'MEDIA_TYPE_MISMATCH','File content does not match its declared format');
    }
    if(await scanner.scan(input)==='infected')throw new AppError(422,'MALWARE_DETECTED','File was rejected by the scanner');
    const metadata:Record<string,unknown>={};let preview:string|undefined,previewMime='image/jpeg';
    if(asset.kind==='image'){
      ensure(Number(asset.size_bytes)<=52428800,422,'IMAGE_TOO_LARGE','Images support up to 50 MiB');
      const unsafe=()=>{throw new AppError(422,'UNSAFE_IMAGE','The image could not be decoded within safe limits');};
      const info=await sharp(input,{limitInputPixels:40000000,failOn:'error'}).metadata().catch(unsafe);
      ensure(info.width&&info.height&&!info.pages,422,'UNSUPPORTED_IMAGE','Use a non-animated supported image');
      metadata.width=info.width;metadata.height=info.height;preview=path.join(temp,'preview.jpg');
      await sharp(input,{limitInputPixels:40000000,failOn:'error'}).rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).flatten({background:'#ffffff'}).jpeg({quality:85,progressive:true}).toFile(preview).catch(unsafe);
    }else if(asset.kind==='model'){
      ensure(asset.mime==='model/gltf-binary',422,'MEDIA_TYPE_MISMATCH','Use a binary glTF model');
      const model=sanitizeModelPreview(await readFile(input));
      metadata.vertices=model.vertices;
      preview=path.join(temp,'preview.glb');previewMime='model/gltf-binary';
      await writeFile(preview,model.bytes);
    }else if(asset.kind==='video'){
      ensure(config.ffmpegCommand&&config.ffprobeCommand,503,'VIDEO_PROCESSOR_NOT_CONFIGURED','Video processing is not configured');
      const options={timeout:120000,maxBuffer:1048576,windowsHide:true,env:childEnv(temp)};
      const probe=await run(config.ffprobeCommand,['-v','error','-protocol_whitelist','file,pipe','-show_format','-show_streams','-of','json',input],options);
      const info=JSON.parse(String(probe.stdout)),stream=info.streams?.find((s:any)=>s.codec_type==='video'),duration=Number(info.format?.duration);
      ensure(stream&&duration>0&&duration<=600&&stream.width<=7680&&stream.height<=4320,422,'VIDEO_LIMIT','Videos support up to 10 minutes and 8K input');
      Object.assign(metadata,{width:stream.width,height:stream.height,durationMs:Math.round(duration*1000)});preview=path.join(temp,'preview.mp4');previewMime='video/mp4';
      await run(config.ffmpegCommand,['-nostdin','-v','error','-threads','2','-protocol_whitelist','file,pipe','-i',input,'-map_metadata','-1','-map','0:v:0','-map','0:a?','-vf','scale=w=1280:h=720:force_original_aspect_ratio=decrease','-c:v','libx264','-preset','veryfast','-crf','25','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-movflags','+faststart','-fs','268435456','-t','600','-y',preview],options);
    }
    const cleanKey='clean/'+asset.project_id+'/'+asset.id;
    const stored=await storage.putFile(cleanKey,input,download.size,asset.mime,download.checksum);metadata.cleanVersion=stored.version;
    let variant:{key:string;checksum:string;size:number;mime:string;storageVersion:string}|undefined;
    if(preview){const key='preview/'+asset.project_id+'/'+asset.id+(asset.kind==='video'?'.mp4':asset.kind==='model'?'.glb':'.jpg'),size=(await stat(preview)).size,hash=await checksum(preview);const saved=await storage.putFile(key,preview,size,previewMime,hash);variant={key,checksum:hash,size,mime:previewMime,storageVersion:saved.version};}
    await projectTransaction(db,job.projectId,async tx=>{
      const current=(await tx.query('SELECT state FROM studio.assets WHERE id=$1 FOR UPDATE',[asset.id])).rows[0];if(current.state==='clean')return;
      ensure(current.state==='processing',409,'ASSET_STATE_CHANGED','Asset processing state changed');
      if(variant)await tx.query(`INSERT INTO studio.asset_variants(project_id,asset_id,kind,key,checksum,metadata) VALUES($1,$2,'preview',$3,$4,$5) ON CONFLICT(asset_id,kind) DO NOTHING`,[asset.project_id,asset.id,variant.key,variant.checksum,JSON.stringify({mime:variant.mime,size:variant.size,storageVersion:variant.storageVersion})]);
      await tx.query("UPDATE studio.assets SET state='clean',clean_key=$2,metadata=$3 WHERE id=$1",[asset.id,cleanKey,JSON.stringify(metadata)]);await audit(tx,undefined,'asset.clean',asset.id,{kind:asset.kind});
    });
  }catch(error){
    const rejected=error instanceof AppError&&error.status===422;
    await projectTransaction(db,job.projectId,async tx=>{await tx.query("UPDATE studio.assets SET state=$2 WHERE id=$1 AND state<>'clean'",[asset.id,rejected?'rejected':'failed']);await audit(tx,undefined,rejected?'asset.rejected':'asset.processing_failed',asset.id,{reason:error instanceof AppError?error.code:'PROCESSING_FAILED'});});
    if(!rejected)throw error;
  }finally{await rm(temp,{recursive:true,force:true});}
}
