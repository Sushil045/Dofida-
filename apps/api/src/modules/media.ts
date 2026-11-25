import {z} from 'zod';
import type {Registry} from '../platform/http.js';
import type {Actor,Tx} from '../platform/database.js';
import {user,project} from '../platform/access.js';
import {ensure,missing} from '../platform/errors.js';
import {digest,token,sha256,safeEqual} from '../platform/crypto.js';
import {enqueue,audit} from '../platform/outbox.js';
import {Storage} from '../../../../packages/integrations/storage.js';
import {empty} from './catalog.js';
import {privateUploadScanLimitMiB} from '../platform/config.js';
import {pipeline} from 'node:stream/promises';
import type { Readable } from 'node:stream';

const allowed:Record<string,string[]>={image:['image/png','image/jpeg','image/webp'],video:['video/mp4','video/quicktime','video/webm'],document:['application/pdf'],archive:['application/zip'],model:['model/gltf-binary']};
const downloadRecheckIntervalMs = 5000;
const downloadRecheckTimeoutMs = 2000;
export async function mediaPermission(tx:Tx,a:Actor,id:string,variant:string,releaseId?:string){
  const asset=(await tx.query('SELECT * FROM studio.assets WHERE id=$1',[id])).rows[0];if(!asset)throw missing();
  await project(tx,a,asset.project_id);ensure(asset.state==='clean',409,'ASSET_NOT_READY','File is not ready for access');
  if(a.mfa&&!a.projectId&&['owner','manager','creative'].includes(a.role))return asset;
  if(asset.owner_id===a.id){await project(tx,a,asset.project_id,'edit');return asset;}
  const visible=variant==='preview'?(await tx.query(`SELECT 1
    WHERE EXISTS (SELECT 1 FROM studio.version_assets va JOIN studio.versions v ON v.id=va.version_id
      WHERE va.asset_id=$1 AND va.role='preview' AND v.published_at IS NOT NULL AND v.withdrawn_at IS NULL)
    OR EXISTS (SELECT 1 FROM studio.project_message_attachments a WHERE a.asset_id=$1)`,[id])).rowCount:(await tx.query(`
    SELECT 1 FROM studio.delivery_items di
    JOIN studio.delivery_releases dr ON dr.id=di.release_id
    JOIN studio.projects p ON p.id=di.project_id
    JOIN studio.versions v ON v.id=di.version_id
    JOIN studio.deliverables d ON d.id=v.deliverable_id
    WHERE di.asset_id=$1 AND dr.withdrawn_at IS NULL AND v.withdrawn_at IS NULL
      AND p.status IN ('delivered','completed') AND d.work_state='completed'
      AND v.number>=d.review_version_number AND di.checksum=$3
      AND (SELECT a.decision FROM studio.approvals a WHERE a.version_id=v.id ORDER BY a.created_at DESC,a.id DESC LIMIT 1)='approved'
      AND NOT EXISTS (
        SELECT 1 FROM studio.delivery_items item
        LEFT JOIN studio.versions current ON current.id=item.version_id
        LEFT JOIN studio.deliverables target ON target.id=current.deliverable_id
        LEFT JOIN studio.assets file ON file.id=item.asset_id
        WHERE item.release_id=dr.id AND (
          current.id IS NULL OR current.withdrawn_at IS NOT NULL OR current.number<target.review_version_number
          OR target.work_state IS DISTINCT FROM 'completed' OR file.state IS DISTINCT FROM 'clean'
          OR file.checksum IS DISTINCT FROM item.checksum
          OR (SELECT a.decision FROM studio.approvals a WHERE a.version_id=current.id
              ORDER BY a.created_at DESC,a.id DESC LIMIT 1) IS DISTINCT FROM 'approved'
        )
      )
      AND ($2::uuid IS NULL OR dr.id=$2) LIMIT 1`,[id,releaseId??null,asset.checksum])).rowCount;
  ensure(visible,404,'NOT_FOUND','File not found');
  if(variant==='original'){
    const ready=(await tx.query('SELECT paid FROM studio.project_ready($1)',[asset.project_id])).rows[0];ensure(ready?.paid,409,'PAYMENT_REQUIRED','Delivery is not available while payment is unresolved');
  }
  return asset;
}

async function recheckOriginal(tx: Tx, actor: Actor, assetId: string, releaseId?: string) {
  const current = await tx.query(`SELECT 1 FROM studio.sessions s JOIN studio.users u ON u.id=s.user_id
    WHERE s.id=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND NOT u.disabled AND u.role=$2
      AND (s.grant_id IS NULL OR studio.tracking_grant_active(s.grant_id))`, [actor.sessionId, actor.role]);
  ensure(current.rowCount, 401, 'DOWNLOAD_EXPIRED', 'Download expired');
  return mediaPermission(tx, actor, assetId, 'original', releaseId);
}

export function mediaRoutes(r:Registry){
  const storage=new Storage(r.config);
  r.add('POST','/projects/:id/uploads','user',z.strictObject({kind:z.enum(['image','video','document','archive','model']),fileName:z.string().min(1).max(180).regex(/^[^\x00-\x1f/\\]+$/),mime:z.string().max(100),sizeBytes:z.number().int().min(1).max(2147483648),checksum:z.string().regex(/^[a-f0-9]{64}$/)}),async(c,d)=>{
    const a=user(c.actor);ensure(allowed[d.kind]?.includes(d.mime),422,'UNSUPPORTED_MEDIA','Unsupported file format');
    ensure(d.kind!=='model'||d.sizeBytes<=8388608,413,'MODEL_PREVIEW_LIMIT','Model previews support up to 8 MiB');
    ensure(c.config.storageMode!=='local'||d.sizeBytes<=8388608,413,'LOCAL_UPLOAD_LIMIT','Local development uploads support up to 8 MiB; use private object storage for larger files');
    ensure(d.sizeBytes <= privateUploadScanLimitMiB * 1024 * 1024,
      413, 'SCAN_UPLOAD_LIMIT', `Files support up to ${privateUploadScanLimitMiB} MiB in the current scanner`);
    const grant=token();const created=await c.db.tx(a,async tx=>{
      await project(tx,a,c.params.id!,'edit');
      const id=crypto.randomUUID(),key='quarantine/'+c.params.id+'/'+id;
      await tx.query(`INSERT INTO studio.assets(id,project_id,owner_id,kind,object_key,size_bytes,mime,original_name,checksum) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,[id,c.params.id,a.id,d.kind,key,d.sizeBytes,d.mime,d.fileName,d.checksum]);
      const upload=(await tx.query(`INSERT INTO studio.upload_sessions(project_id,asset_id,token_digest,expires_at) VALUES($1,$2,$3,now()+interval '15 minutes') RETURNING id`,[c.params.id,id,digest(c.config.secret,grant)])).rows[0];
      return {id:upload.id,assetId:id,key};
    });
    return {id:created.id,assetId:created.assetId,expiresIn:900,upload:c.config.storageMode==='s3'?await storage.uploadUrl(created.key,d.sizeBytes,d.mime,d.checksum):{path:'/api/v1/uploads/'+created.id+'/body',method:'PUT',headers:{'Content-Type':'application/octet-stream',Authorization:'Bearer '+grant}}};
  });
  r.add('PUT','/uploads/:id/body','capability',z.any(),async(c,d)=>{
    ensure(c.config.storageMode==='local',404,'NOT_FOUND','Upload endpoint not found');
    const raw=c.req.headers.authorization;ensure(typeof raw==='string'&&raw.startsWith('Bearer ')&&raw.length<200,401,'UPLOAD_REQUIRED','Upload authorization is required');
    const upload=(await c.db.pool.query('SELECT studio.upload_project($1,$2) AS project_id',[c.params.id,digest(c.config.secret,raw.slice(7))])).rows[0];
    // upload_sessions uses RLS: the capability lookup below is a narrow SQL function.
    ensure(upload?.project_id,401,'UPLOAD_EXPIRED','Upload authorization expired');
    return c.db.tx(undefined,async tx=>{
      await tx.query("SELECT set_config('studio.project_id',$1,true)",[upload.project_id]);
      const row=(await tx.query('SELECT a.* FROM studio.assets a JOIN studio.upload_sessions u ON u.asset_id=a.id WHERE u.id=$1 AND u.completed_at IS NULL AND u.expires_at>now() FOR UPDATE OF a',[c.params.id])).rows[0];ensure(row&&row.state==='pending',409,'UPLOAD_CLOSED','Upload is closed');
      ensure(Buffer.isBuffer(d)&&d.length===Number(row.size_bytes)&&safeEqual(sha256(d),row.checksum),422,'UPLOAD_MISMATCH','File bytes do not match the upload declaration');
      await storage.put(row.object_key,d,row.mime);return {uploaded:true};
    }, 'upload_body');
  });
  r.add('POST','/uploads/:id/complete','user',empty,async c=>{
    const a=user(c.actor);return c.db.tx(a,async tx=>{
      const row=(await tx.query('SELECT u.*,a.object_key,a.size_bytes,a.checksum,a.owner_id,a.state FROM studio.upload_sessions u JOIN studio.assets a ON a.id=u.asset_id WHERE u.id=$1 FOR UPDATE OF u,a',[c.params.id])).rows[0];if(!row)throw missing();
      await project(tx,a,row.project_id,'edit');ensure(row.owner_id===a.id||(a.mfa&&!a.projectId&&a.role!=='customer'),403,'FORBIDDEN','Only the uploader or staff can complete this upload');
      if(row.completed_at)return {queued:true,assetId:row.asset_id};
      ensure(new Date(row.expires_at)>new Date(),409,'UPLOAD_EXPIRED','Upload expired');
      const head=await storage.head(row.object_key);ensure(head.size===Number(row.size_bytes)&&head.checksum===row.checksum&&head.version,409,'UPLOAD_MISMATCH','Uploaded bytes or immutable storage version could not be verified');
      await tx.query("UPDATE studio.assets SET state='quarantined',storage_version=$2 WHERE id=$1",[row.asset_id,head.version]);
      await tx.query('UPDATE studio.upload_sessions SET completed_at=now() WHERE id=$1',[row.id]);
      await enqueue(tx,'media.process','media:'+row.asset_id,{assetId:row.asset_id,projectId:row.project_id});await audit(tx,a.id,'upload.quarantined',row.asset_id);return {queued:true,assetId:row.asset_id};
    });
  });
  r.add('GET','/assets/:id','user',empty,async c=>{const a=user(c.actor);return c.db.tx(a,async tx=>{const row=(await tx.query('SELECT id,project_id,owner_id,state,kind,original_name,metadata FROM studio.assets WHERE id=$1',[c.params.id])).rows[0];if(!row)throw missing();await project(tx,a,row.project_id);if(row.owner_id!==a.id)await mediaPermission(tx,a,row.id,'preview');return {id:row.id,state:row.state,kind:row.kind,name:row.original_name,metadata:row.metadata};});});
  r.add('POST','/assets/:id/downloads','user',z.strictObject({variant:z.enum(['preview','original']),releaseId:z.uuid().optional()}),async(c,d)=>{const a=user(c.actor),raw=token();return c.db.tx(a,async tx=>{const asset=await mediaPermission(tx,a,c.params.id!,d.variant,d.releaseId);await tx.query(`INSERT INTO studio.download_tickets(token_digest,session_id,asset_id,variant,release_id,expires_at) VALUES($1,$2,$3,$4,$5,now()+interval '60 seconds')`,[digest(c.config.secret,raw),a.sessionId,c.params.id,d.variant,d.releaseId??null]);return {path:(c.config.supabase?'/api/downloads/':'/api/v1/downloads/')+raw,expiresIn:60,
    ...(asset.kind==='model'&&d.variant==='preview'&&{previewNotice:'This geometry-only preview can be saved. Production files use the separate authorized delivery workflow.'}),
  };});});
  r.add('GET','/downloads/:ticket','capability',empty,async c=>{
    ensure(c.params.ticket!.length<150,404,'NOT_FOUND','Download not found');
    const row=(await c.db.pool.query(`SELECT d.*,s.user_id,s.mfa,s.project_id,s.grant_id,s.created_at,u.role FROM studio.find_download($1) d JOIN studio.sessions s ON s.id=d.session_id JOIN studio.users u ON u.id=s.user_id WHERE d.token_digest=$1 AND d.expires_at>now() AND s.expires_at>now() AND s.revoked_at IS NULL AND NOT u.disabled AND (s.grant_id IS NULL OR studio.tracking_grant_active(s.grant_id))`,[digest(c.config.secret,c.params.ticket!)])).rows[0];ensure(row,401,'DOWNLOAD_EXPIRED','Download expired');
    const a=user(c.actor);
    ensure(a.sessionId===row.session_id && a.id===row.user_id,401,'DOWNLOAD_EXPIRED','Download expired');
    const range=c.req.get('range');
    ensure(!range || /^bytes=(?:\d{1,12}-\d{0,12}|-\d{1,12})$/.test(range),416,'INVALID_RANGE','Only a single byte range is supported');
    let openedStream: Readable | undefined;
    const file=await c.db.tx(a,async tx=>{
      const asset=await mediaPermission(tx,a,row.asset_id,row.variant,row.release_id);
      if(row.variant==='preview'){
        const preview=(await tx.query("SELECT key,checksum,metadata FROM studio.asset_variants WHERE asset_id=$1 AND kind='preview'",[asset.id])).rows[0];
        ensure(preview,409,'PREVIEW_NOT_READY','Preview is unavailable');
        const extension=asset.kind==='video'?'mp4':asset.kind==='model'?'glb':'jpg';
        const mime=asset.kind==='video'?'video/mp4':asset.kind==='model'?'model/gltf-binary':'image/jpeg';
        let version = preview.metadata.storageVersion as string | undefined;
        if (c.config.storageMode === 's3' && version === undefined) {
          // Older preview rows have a checksum but no recorded object version.
          const legacy = await storage.head(preview.key).catch(() => undefined);
          ensure(legacy && legacy.checksum === preview.checksum, 409, 'PREVIEW_NOT_READY', 'The preview could not be verified');
          version = legacy.version;
        }
        const opened = await storage.download(preview.key,'preview.'+extension,mime,version,range);
        if ('stream' in opened) openedStream = opened.stream;
        return opened;
      }
      const redemption=range
        ? await tx.query("SELECT 1 FROM studio.download_redemptions WHERE ticket_id=$1",[row.id])
        : await tx.query("INSERT INTO studio.download_redemptions(ticket_id,session_id) VALUES($1,$2) ON CONFLICT DO NOTHING",[row.id,a.sessionId]);
      ensure(redemption.rowCount,409,'DOWNLOAD_REDEMPTION_REQUIRED',range?'Start the download before resuming it':'This download has already started; resume it by byte range');
      const version=asset.metadata.cleanVersion;
      ensure(typeof version==='string' && asset.clean_key && asset.checksum,409,'FILE_NOT_READY','Final file verification is unavailable');
      const object=await storage.head(asset.clean_key,version).catch(()=>undefined);
      ensure(object?.checksum===asset.checksum && object?.version===version && object?.size===Number(asset.size_bytes),
        409,'FILE_NOT_READY','The final file could not be verified');
      const opened = await storage.download(asset.clean_key,asset.original_name,asset.mime,version,range);
      if ('stream' in opened) openedStream = opened.stream;
      const current = await recheckOriginal(tx,a,row.asset_id,row.release_id);
      ensure(current.clean_key===asset.clean_key && current.checksum===asset.checksum &&
        current.metadata.cleanVersion===version, 409, 'FILE_NOT_READY', 'The final file changed before download');
      return opened;
    }).catch(error => {
      openedStream?.destroy();
      throw error;
    });
    c.res.setHeader('Cache-Control','private, no-store');
    c.res.setHeader('Content-Type','application/octet-stream');
    c.res.setHeader('Content-Disposition',file.disposition);
    c.res.setHeader('Accept-Ranges','bytes');
    let checking=false;
    let deadline: ReturnType<typeof setTimeout> | undefined;
    const check=row.variant==='original'?setInterval(()=>{
      if(checking||c.res.destroyed)return;
      checking=true;
      deadline=setTimeout(()=>c.res.destroy(),downloadRecheckTimeoutMs);
      void c.db.tx(a,tx=>recheckOriginal(tx,a,row.asset_id,row.release_id)).catch(()=>c.res.destroy()).finally(()=>{
        clearTimeout(deadline);
        checking=false;
      });
    },downloadRecheckIntervalMs):undefined;
    try {
      if('stream' in file && file.stream){
        if(file.range){c.res.status(206);c.res.setHeader('Content-Range',file.range);}
        if(file.length!==undefined)c.res.setHeader('Content-Length',file.length);
        await pipeline(file.stream,c.res);
        return;
      }
      await new Promise<void>((resolve,reject)=>c.res.sendFile(file.file!,{dotfiles:'allow'},error=>error?reject(error):resolve()));
    } finally {
      if(check)clearInterval(check);
      clearTimeout(deadline);
    }
  });
}
