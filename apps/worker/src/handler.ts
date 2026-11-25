import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport/index.js';
import {z} from 'zod';
import type {Database} from '../../api/src/platform/database.js';
import type {RuntimeConfig} from '../../api/src/platform/config.js';
import {unseal} from '../../api/src/platform/crypto.js';
import {ensure,AppError} from '../../api/src/platform/errors.js';
import {Storage} from '../../../packages/integrations/storage.js';
import {PaymentGateway} from '../../../packages/integrations/payments.js';
import {reconcilePayment} from '../../api/src/modules/billing.js';
import {ClamScanner,processAsset} from './media.js';
import {preparePublicMedia} from './public-media.js';

export function createJobHandler(db:Database,config:RuntimeConfig){
  const storage=new Storage(config),scanner=new ClamScanner(config),payments=new PaymentGateway(config);
  return async(job:{id:string;type:string;payload:Record<string,unknown>})=>{
    z.uuid().parse(job.id);
    if(job.type==='mail'){
      const id=z.uuid().parse(job.payload.envelopeId);
      await db.tx(undefined,async tx=>{
        const envelope=(await tx.query('SELECT * FROM studio.secure_envelopes WHERE id=$1 FOR UPDATE',[id])).rows[0];
        if(!envelope||envelope.consumed_at)return;
        if(new Date(envelope.expires_at)>new Date()){
          const mail=z.object({to:z.email(),subject:z.string().max(300),text:z.string().max(20000)}).parse(unseal(config.envelopeKey,envelope.ciphertext));
          if(config.mailTransport==='local'){
            ensure(!config.production,503,'MAIL_NOT_CONFIGURED','Development mail transport is unavailable in production');
            const root=path.resolve(config.mailRoot??'.local/mail');await mkdir(root,{recursive:true});
            try{await writeFile(path.join(root,job.id+'.json'),JSON.stringify(mail),{flag:'wx',mode:0o600});}catch(error){if((error as NodeJS.ErrnoException).code!=='EEXIST')throw error;}
          }else{
            ensure(config.smtpUrl&&config.mailFrom,503,'MAIL_NOT_CONFIGURED','Mail transport is not configured');
            const options:SMTPTransport.Options={url:config.smtpUrl,requireTLS:config.production,connectionTimeout:5000,socketTimeout:8000};
            const transport=nodemailer.createTransport(options);
            try{await transport.sendMail({...mail,from:config.mailFrom,messageId:'<'+job.id+'@studio.local>'});}finally{transport.close();}
          }
        }
        await tx.query("UPDATE studio.secure_envelopes SET consumed_at=now(),ciphertext='' WHERE id=$1",[id]);
      });return;
    }
    if(job.type==='media.process'){
      await processAsset(db,storage,scanner,config,z.object({projectId:z.uuid(),assetId:z.uuid()}).parse(job.payload));return;
    }
    if(job.type==='content.publish-media'){
      await preparePublicMedia(db,storage,z.object({projectId:z.uuid(),publicMediaId:z.uuid()}).parse(job.payload));return;
    }
    if(job.type==='payment.reconcile'){
      const id=z.uuid().parse(job.payload.attemptId);
      const result=await reconcilePayment(db,payments,id);
      ensure(!result.requiresManualReconciliation,409,'MANUAL_RECONCILIATION_REQUIRED','Provider reference requires staff review');
      const state=await db.tx(undefined,async tx=>(await tx.query('SELECT status FROM studio.payment_attempts WHERE id=$1',[id])).rows[0],'billing');
      ensure(state?.status==='captured'||state?.status==='cancelled'||state?.status==='failed',409,'PAYMENT_PENDING','Provider payment remains pending');return;
    }
    throw new AppError(422,'UNKNOWN_JOB_TYPE','No handler exists for this job type');
  };
}
