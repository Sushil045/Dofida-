import {createReadStream,createWriteStream} from 'node:fs';
import {mkdir,stat,readFile,unlink,open} from 'node:fs/promises';
import path from 'node:path';
import {Readable,Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {createHash} from 'node:crypto';
import {S3Client,PutObjectCommand,HeadObjectCommand,GetObjectCommand} from '@aws-sdk/client-s3';
import {getSignedUrl} from '@aws-sdk/s3-request-presigner';
import type {RuntimeConfig} from '../../apps/api/src/platform/config.js';
import {ensure,AppError} from '../../apps/api/src/platform/errors.js';

function requireVersion(version: string | undefined, expected?: string) {
  ensure(version && version !== 'null' && (!expected || version === expected),
    409, 'STORAGE_VERSION_REQUIRED', 'The immutable storage version could not be verified');
  return version;
}

export class Storage {
  private root:string;
  private s3?:S3Client;
  constructor(readonly config:RuntimeConfig){
    this.root=path.resolve(config.storageRoot??'.local/storage');
    if(config.storageMode==='s3')this.s3=new S3Client({region:config.s3.region,endpoint:config.s3.endpoint,forcePathStyle:!!config.s3.endpoint,...(config.s3.key&&config.s3.secret?{credentials:{accessKeyId:config.s3.key,secretAccessKey:config.s3.secret}}:{})});
  }
  private location(key:string){
    ensure(/^[a-z]+\/[a-f0-9-]+\/[a-f0-9-]+(?:\.[a-z0-9]+)?$/.test(key),422,'INVALID_STORAGE_KEY','Invalid storage object');
    return path.join(this.root,...key.split('/'));
  }
  async head(key:string,version?:string, signal?:AbortSignal){
    const file=this.location(key);
    if(this.s3){
      const result=await this.s3.send(new HeadObjectCommand({Bucket:this.config.s3.bucket,Key:key,VersionId:version,ChecksumMode:'ENABLED'}),{abortSignal:signal});
      return {size:result.ContentLength??0,version:requireVersion(result.VersionId,version),checksum:result.ChecksumSHA256&&result.ChecksumType!=='COMPOSITE'?Buffer.from(result.ChecksumSHA256,'base64').toString('hex'):undefined};
    }
    const info=await stat(file);const hash=createHash('sha256');for await(const chunk of createReadStream(file,{signal}))hash.update(chunk);return {size:info.size,version:'local-immutable',checksum:hash.digest('hex')};
  }
  async put(key:string,bytes:Buffer,mime:string){
    const file=this.location(key),checksum=createHash('sha256').update(bytes).digest('hex');
    let version: string | undefined;
    try{
      if(this.s3){
        const saved=await this.s3.send(new PutObjectCommand({Bucket:this.config.s3.bucket,Key:key,Body:bytes,ContentLength:bytes.length,ContentType:mime,ChecksumSHA256:Buffer.from(checksum,'hex').toString('base64'),IfNoneMatch:'*',ServerSideEncryption:'AES256'}));
        version=requireVersion(saved.VersionId);
      }
      else {await mkdir(path.dirname(file),{recursive:true});const {writeFile}=await import('node:fs/promises');await writeFile(file,bytes,{flag:'wx',mode:0o600});}
    }catch(error){if((error as any).code==='EEXIST'||(error as any).$metadata?.httpStatusCode===412)throw new AppError(409,'UPLOAD_ALREADY_WRITTEN','This upload has already been written');throw error;}
    return this.head(key, version);
  }
  async putFile(key:string,file:string,size:number,mime:string,checksum:string){
    this.location(key);
    let version: string | undefined;
    try{
      if(this.s3){
        const saved=await this.s3.send(new PutObjectCommand({Bucket:this.config.s3.bucket,Key:key,Body:createReadStream(file),ContentLength:size,ContentType:mime,ChecksumSHA256:Buffer.from(checksum,'hex').toString('base64'),IfNoneMatch:'*',ServerSideEncryption:'AES256'}));
        version=requireVersion(saved.VersionId);
      }
      else {const target=this.location(key);await mkdir(path.dirname(target),{recursive:true});await pipeline(createReadStream(file),createWriteStream(target,{flags:'wx',mode:0o600}));}
    }catch(error){
      if((error as any).code!=='EEXIST'&&(error as any).$metadata?.httpStatusCode!==412)throw error;
      const prior=await this.head(key);ensure(prior.size===size&&prior.checksum===checksum,409,'STORAGE_CONFLICT','Stored bytes differ from this operation');
      return prior;
    }
    return this.head(key, version);
  }
  async uploadUrl(key:string,size:number,mime:string,checksum:string){
    this.location(key);ensure(this.s3,503,'STORAGE_NOT_CONFIGURED','Direct upload storage is not configured');
    const headers={'Content-Type':mime,'If-None-Match':'*','x-amz-checksum-sha256':Buffer.from(checksum,'hex').toString('base64'),'x-amz-server-side-encryption':'AES256'};
    const url=await getSignedUrl(this.s3,new PutObjectCommand({Bucket:this.config.s3.bucket,Key:key,ContentType:mime,ContentLength:size,ChecksumSHA256:headers['x-amz-checksum-sha256'],IfNoneMatch:'*',ServerSideEncryption:'AES256'}),{expiresIn:900,signableHeaders:new Set(['content-type','content-length','if-none-match','x-amz-checksum-sha256','x-amz-server-side-encryption'])});return {url,method:'PUT',headers};
  }
  private async getObject(key: string, version?: string, range?: string) {
    if (version !== undefined) requireVersion(version);
    const result = await this.s3!.send(new GetObjectCommand({
      Bucket: this.config.s3.bucket, Key: key, VersionId: version, Range: range,
    }));
    ensure(result.Body instanceof Readable, 502, 'FILE_NOT_READY', 'File stream is unavailable');
    try {
      requireVersion(result.VersionId, version);
    } catch (error) {
      result.Body.destroy();
      throw error;
    }
    return { stream: result.Body, length: result.ContentLength, range: result.ContentRange };
  }
  async toFile(key:string,target:string,maxBytes:number,version?:string){
    const location=this.location(key);
    // Claim the destination before opening the source. A failed exclusive open
    // must never remove a sealed file owned by an earlier operation.
    const destination=await open(target,'wx',0o600);
    try{
      const source=this.s3?(await this.getObject(key,version)).stream:createReadStream(location);
      let size=0;const hash=createHash('sha256');const limit=new Transform({transform(chunk,_encoding,callback){size+=chunk.length;if(size>maxBytes){callback(new AppError(413,'FILE_TOO_LARGE','File exceeds its limit'));return;}hash.update(chunk);callback(null,chunk);}});
      await pipeline(source,limit,destination.createWriteStream());
      return {size,checksum:hash.digest('hex')};
    }catch(error){
      await destination.close().catch(()=>{});
      await unlink(target).catch(()=>{});
      throw error;
    }finally{await destination.close().catch(()=>{});}
  }
  async download(key:string,name:string,mime:string,version?:string,range?:string){
    const location=this.location(key);
    const disposition='attachment; filename="'+name.replace(/[^a-zA-Z0-9_.-]/g,'_').slice(0,120)+'"';
    if(this.s3){
      return {...await this.getObject(key,requireVersion(version),range),disposition,mime};
    }
    return {file:location,disposition,mime};
  }
  close(){this.s3?.destroy();}
}
