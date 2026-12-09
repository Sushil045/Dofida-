import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,stat} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client} from '@aws-sdk/client-s3';
import {Readable} from 'node:stream';
import {Storage} from '../packages/integrations/storage.js';
import {parseConfig} from '../apps/api/src/platform/config.js';

async function fixture(run:(storage:Storage,root:string,key:string,bytes:Buffer)=>Promise<void>){
 const root=await mkdtemp(path.join(os.tmpdir(),'dofida-sealing-'));
 const storage=new Storage(parseConfig({NODE_ENV:'test',DATABASE_URL:'postgres://test:test@localhost/test',TOKEN_SECRET:'a'.repeat(64),ENVELOPE_KEY:'b'.repeat(64),STORAGE_MODE:'local',STORAGE_ROOT:root}));
 const key='quarantine/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222';
 const bytes=Buffer.from('synthetic quarantine content');
 try{await storage.put(key,bytes,'application/octet-stream');await run(storage,root,key,bytes);}
 finally{storage.close();await rm(root,{recursive:true,force:true});}
}
test('sealing refuses an existing destination without deleting its verified bytes',async()=>{
 await fixture(async(storage,root,key,bytes)=>{
  const target=path.join(root,'sealed-input');await writeFile(target,bytes);
  await assert.rejects(storage.toFile(key,target,1000),{code:'EEXIST'});
  assert.deepEqual(await readFile(target),bytes);
 });
});
test('sealing enforces byte limit, removes its own partial file and permits a clean retry',async()=>{
 await fixture(async(storage,root,key,bytes)=>{
  const target=path.join(root,'bounded-input');
  await assert.rejects(storage.toFile(key,target,1),{code:'FILE_TOO_LARGE'});
  await assert.rejects(stat(target),{code:'ENOENT'});
  const sealed=await storage.toFile(key,target,bytes.length);
  assert.equal(sealed.size,bytes.length);
  assert.equal(sealed.checksum,createHash('sha256').update(bytes).digest('hex'));
  assert.deepEqual(await readFile(target),bytes);
 });
});
test('a missing source cannot remove an existing destination',async()=>{
 await fixture(async(storage,root,_key,bytes)=>{
  const target=path.join(root,'existing-input');await writeFile(target,bytes);
  const absent='quarantine/11111111-1111-4111-8111-111111111111/33333333-3333-4333-8333-333333333333';
  await assert.rejects(storage.toFile(absent,target,1000));
  assert.deepEqual(await readFile(target),bytes);
 });
});

test('late reuse cannot overwrite quarantine bytes or their sealed scan copy',async()=>{
 await fixture(async(storage,root,key,bytes)=>{
  const target=path.join(root,'sealed-copy');await storage.toFile(key,target,bytes.length);
  await assert.rejects(storage.put(key,Buffer.from('replacement'),'application/octet-stream'),{code:'UPLOAD_ALREADY_WRITTEN'});
  assert.deepEqual(await readFile(target),bytes);
  assert.equal((await storage.head(key)).checksum,createHash('sha256').update(bytes).digest('hex'));
 });
});

test('missing source removes only a new destination owned by the failed operation',async()=>{
 await fixture(async(storage,root)=>{
  const target=path.join(root,'new-input');
  const absent='quarantine/11111111-1111-4111-8111-111111111111/44444444-4444-4444-8444-444444444444';
  await assert.rejects(storage.toFile(absent,target,1000),{code:'ENOENT'});
  await assert.rejects(stat(target),{code:'ENOENT'});
 });
});

test('F10 S3 sealing requires a real version and reads back the version created by the write', async t => {
  const storage = new Storage(parseConfig({
    NODE_ENV:'test', DATABASE_URL:'postgres://test:test@localhost/test',
    TOKEN_SECRET:'a'.repeat(64), ENVELOPE_KEY:'b'.repeat(64),
    STORAGE_MODE:'s3', S3_BUCKET:'synthetic-fixture', S3_REGION:'us-east-1',
  }));
  const key = 'clean/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222';
  const bytes = Buffer.from('synthetic bytes');
  let version: string | undefined = 'null';
  const headVersions: Array<string | undefined> = [];
  let downloaded: Readable | undefined;
  t.mock.method(S3Client.prototype, 'send', async (command: unknown) => {
    if (command instanceof PutObjectCommand) {
      assert.equal(command.input.IfNoneMatch, '*');
      return { VersionId: 'written-version' };
    }
    if (command instanceof GetObjectCommand) {
      assert.equal(command.input.VersionId, 'written-version');
      downloaded = Readable.from([bytes]);
      return { VersionId: version, Body: downloaded };
    }
    assert.ok(command instanceof HeadObjectCommand);
    headVersions.push(command.input.VersionId);
    return { VersionId: version, ContentLength: bytes.length };
  });
  try {
    await assert.rejects(storage.head(key), { code: 'STORAGE_VERSION_REQUIRED' });
    version = undefined;
    await assert.rejects(storage.head(key), { code: 'STORAGE_VERSION_REQUIRED' });
    version = 'written-version';
    const saved = await storage.put(key, bytes, 'application/octet-stream');
    assert.equal(saved.version, 'written-version');
    assert.deepEqual(headVersions, [undefined, undefined, 'written-version']);
    version = 'different-version';
    await assert.rejects(storage.head(key, 'written-version'), { code: 'STORAGE_VERSION_REQUIRED' });
    await assert.rejects(storage.download(key, 'file', 'application/octet-stream', 'written-version'), {
      code: 'STORAGE_VERSION_REQUIRED',
    });
    assert.ok(downloaded?.destroyed);
  } finally { storage.close(); }
});

test('F10-01 managed storage refuses a late overwrite of an existing object (simulated S3 conditional write)', async t => {
  const storage = new Storage(parseConfig({
    NODE_ENV:'test', DATABASE_URL:'postgres://test:test@localhost/test',
    TOKEN_SECRET:'a'.repeat(64), ENVELOPE_KEY:'b'.repeat(64),
    STORAGE_MODE:'s3', S3_BUCKET:'synthetic-fixture', S3_REGION:'us-east-1',
  }));
  const objects = new Map<string, Buffer>();
  t.mock.method(S3Client.prototype, 'send', async (command: unknown) => {
    assert.ok(command instanceof PutObjectCommand || command instanceof HeadObjectCommand);
    const key = String(command.input.Key);
    if (command instanceof PutObjectCommand) {
      // Real S3 answers If-None-Match:* on an existing key with 412 Precondition Failed.
      if (command.input.IfNoneMatch === '*' && objects.has(key)) throw Object.assign(new Error('PreconditionFailed'), { $metadata: { httpStatusCode: 412 } });
      objects.set(key, Buffer.from(command.input.Body as Buffer));
      return { VersionId: 'v1' };
    }
    return { VersionId: 'v1', ContentLength: objects.get(key)?.length };
  });
  try {
    const key = 'clean/11111111-1111-4111-8111-111111111111/33333333-3333-4333-8333-333333333333';
    await storage.put(key, Buffer.from('scanned original'), 'image/png');
    await assert.rejects(storage.put(key, Buffer.from('late replacement'), 'image/png'), { code: 'UPLOAD_ALREADY_WRITTEN' });
    assert.equal(objects.get(key)?.toString(), 'scanned original');
  } finally { storage.close(); }
});
