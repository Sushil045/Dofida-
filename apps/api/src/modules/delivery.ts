import {z} from 'zod';
import type {Registry} from '../platform/http.js';
import {user,staff,project} from '../platform/access.js';
import {ensure,missing} from '../platform/errors.js';
import {sha256} from '../platform/crypto.js';
import {once} from '../platform/idempotency.js';
import {audit} from '../platform/outbox.js';
import {empty} from './catalog.js';
import {readiness} from './projects.js';
import {sendMail} from './identity.js';
import {collectDeliveryManifest,deliveryItem} from './delivery-manifest.js';

export function deliveryRoutes(r:Registry){
  r.add('GET','/projects/:id/deliveries','user',empty,async c=>{const a=user(c.actor);return c.db.tx(a,async tx=>{await project(tx,a,c.params.id!);const releases=(await tx.query('SELECT id,number,manifest_digest,released_at,withdrawn_at,acknowledged_at FROM studio.delivery_releases WHERE project_id=$1 ORDER BY number DESC LIMIT 100',[c.params.id])).rows;const items=(await tx.query('SELECT release_id,version_id,asset_id,label,format,checksum FROM studio.delivery_items WHERE project_id=$1',[c.params.id])).rows;return releases.map(release=>({...release,items:items.filter(i=>i.release_id===release.id)}));});});
  r.add('POST','/staff/projects/:id/deliveries','staff',z.strictObject({expectedRevision:z.number().int().positive(),items:z.array(deliveryItem).min(1).max(300)}),async(c,d)=>{
    const a=staff(c.actor,['owner','manager']);return c.db.tx(a,async tx=>{
      await project(tx,a,c.params.id!);
      return once(tx,c.config.secret,a.id,'delivery:'+c.params.id,c.key,d,async()=>{
        const p=(await tx.query('SELECT * FROM studio.projects WHERE id=$1 FOR UPDATE',[c.params.id])).rows[0];
        ensure(p.revision===d.expectedRevision,409,'STALE_REVISION','Refresh the project');
        ensure(['in_review','ready_for_delivery','delivered'].includes(p.status),409,'DELIVERY_NOT_READY','Project must finish review before delivery');
        ensure((await readiness(tx,p.id)).ready,409,'DELIVERY_NOT_READY','Required brief or payment is unresolved');
        const manifest=(await collectDeliveryManifest(tx,p,d.items)).map(({versionId,assetId,label,format,checksum})=>({versionId,assetId,label,format,checksum}));
        const digest=sha256(JSON.stringify({projectId:p.id,items:manifest}));
        const release=(await tx.query('INSERT INTO studio.delivery_releases(project_id,number,manifest_digest,released_by) SELECT $1,coalesce(max(number),0)+1,$2,$3 FROM studio.delivery_releases WHERE project_id=$1 RETURNING id,number,manifest_digest',[p.id,digest,a.id])).rows[0];
        for(const item of manifest)await tx.query('INSERT INTO studio.delivery_items(project_id,release_id,version_id,asset_id,label,format,checksum) VALUES($1,$2,$3,$4,$5,$6,$7)',[p.id,release.id,item.versionId,item.assetId,item.label,item.format,item.checksum]);
        await tx.query("UPDATE studio.projects SET status='delivered',revision=revision+1,updated_at=now() WHERE id=$1",[p.id]);
        const recipient=(await tx.query(`SELECT u.id,u.email FROM studio.users u JOIN studio.orders o ON o.buyer_id=u.id
          JOIN studio.order_items i ON i.order_id=o.id JOIN studio.client_members m ON m.client_id=o.client_id AND m.user_id=u.id
          WHERE i.id=$1 AND m.revoked_at IS NULL AND m.role='buyer' AND NOT u.disabled`,[p.order_item_id])).rows[0];
        if(recipient){
          await tx.query("INSERT INTO studio.delivery_notices(release_id,project_id,recipient_id) VALUES($1,$2,$3)",
            [release.id,p.id,recipient.id]);
          const portal=new URL("/live",c.config.origin);
          portal.searchParams.set("project",c.params.id!);
          portal.searchParams.set("view","payment");
          await sendMail(tx,c,{to:recipient.email,subject:'Your project files are ready',
            text:'Your approved project files are ready. Sign in to Dofida Live to open your project and review delivery: '+portal},
            'delivery:'+release.id,1440);
        }
        await audit(tx,a.id,'delivery.released',release.id,{manifestDigest:digest});return release;
      });
    });
  });
  r.add('POST','/delivery-releases/:id/acknowledge','user',empty,async c=>{const a=user(c.actor);return c.db.tx(a,async tx=>{
    const release=(await tx.query('SELECT * FROM studio.delivery_releases WHERE id=$1 AND withdrawn_at IS NULL FOR UPDATE',[c.params.id])).rows[0];if(!release)throw missing();
    await project(tx,a,release.project_id,'approve');ensure(a.role==='customer'||a.projectId,403,'CLIENT_APPROVAL_REQUIRED','Delivery acknowledgement requires the client');
    await tx.query('UPDATE studio.delivery_releases SET acknowledged_at=coalesce(acknowledged_at,now()) WHERE id=$1',[release.id]);
    const latest=(await tx.query('SELECT id FROM studio.delivery_releases WHERE project_id=$1 AND withdrawn_at IS NULL ORDER BY number DESC LIMIT 1',[release.project_id])).rows[0];
    if(latest?.id===release.id)await tx.query("UPDATE studio.projects SET status='completed',revision=revision+1 WHERE id=$1 AND status='delivered'",[release.project_id]);
    await audit(tx,a.id,'delivery.acknowledged',release.id);return {acknowledged:true};
  });});
  r.add('POST','/staff/delivery-releases/:id/withdraw','staff',z.strictObject({reason:z.string().min(1).max(1000)}),async(c,d)=>{const a=staff(c.actor,['owner','manager']);return c.db.tx(a,async tx=>{
    const release=(await tx.query('SELECT * FROM studio.delivery_releases WHERE id=$1 FOR UPDATE',[c.params.id])).rows[0];if(!release)throw missing();await project(tx,a,release.project_id);
    await tx.query('UPDATE studio.delivery_releases SET withdrawn_at=coalesce(withdrawn_at,now()) WHERE id=$1',[release.id]);
    await tx.query("UPDATE studio.projects SET status='in_review',revision=revision+1 WHERE id=$1 AND status IN('delivered','completed')",[release.project_id]);await audit(tx,a.id,'delivery.withdrawn',release.id,{reason:d.reason});return {withdrawn:true};
  });});
}


