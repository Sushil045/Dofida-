import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchPublicApi } from "../apps/web/app/public-api.js";

test("F26 public upstream rejects remote HTTP and confines requests to its API prefix", async t => {
  const old=process.env.DOFIDA_PUBLIC_API_URL,local=process.env.DOFIDA_LOCAL_PUBLIC_API_TEST;
  const fetch=t.mock.method(globalThis,"fetch",async()=>Response.json({ok:true}));
  t.after(()=>{
    if(old===undefined)delete process.env.DOFIDA_PUBLIC_API_URL;
    else process.env.DOFIDA_PUBLIC_API_URL=old;
    if(local===undefined)delete process.env.DOFIDA_LOCAL_PUBLIC_API_TEST;
    else process.env.DOFIDA_LOCAL_PUBLIC_API_TEST=local;
  });
  process.env.DOFIDA_LOCAL_PUBLIC_API_TEST="1";
  process.env.DOFIDA_PUBLIC_API_URL="http://api.example.invalid/api/v1";
  assert.equal(await fetchPublicApi("/enquiries","{}"),null);
  process.env.DOFIDA_PUBLIC_API_URL="https://api.example.invalid/api/v1";
  assert.equal(await fetchPublicApi("/../../outside"),null);
  assert.equal(fetch.mock.callCount(),0);
  assert.ok(await fetchPublicApi("/enquiries","{}"));
  assert.ok(await fetchPublicApi("/work?limit=10"));
  process.env.DOFIDA_PUBLIC_API_URL="http://127.0.0.1:4100/api/v1";
  assert.ok(await fetchPublicApi("/contact"));
  delete process.env.DOFIDA_LOCAL_PUBLIC_API_TEST;
  assert.equal(await fetchPublicApi("/contact"),null);
  assert.equal(fetch.mock.callCount(),3);
});
