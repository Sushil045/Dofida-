import assert from "node:assert/strict";
import { test } from "node:test";
import { modelLimit,sanitizeModelPreview } from "../apps/worker/src/model-preview.js";

import { modelFixture } from "./model-fixture.js";

test("F23 rebuilds bounded GLB geometry without source metadata or remote resources",()=>{
  const model=sanitizeModelPreview(modelFixture());
  assert.equal(model.vertices,3);
  assert.doesNotMatch(model.bytes.toString(),/Fixture name|generator/);
  assert.deepEqual(sanitizeModelPreview(model.bytes),model);
  const invalid=[
    modelFixture({images:[{uri:"https://example.invalid/remote-texture.png"}]}),
    modelFixture({buffers:[{byteLength:36,uri:"data:application/octet-stream,unused"}]}),
    modelFixture({extensionsRequired:["KHR_draco_mesh_compression"]}),
    modelFixture({accessors:[{bufferView:0,componentType:5126,count:300000,type:"VEC3"}]}),
    modelFixture({bufferViews:[{buffer:0,byteLength:200000}]}),
    modelFixture().subarray(0,35),
    Buffer.alloc(modelLimit+1),
  ];
  for(const fixture of invalid)assert.throws(()=>sanitizeModelPreview(fixture),{code:"MODEL_PREVIEW_INVALID"});
  const nonFinite=modelFixture();
  nonFinite.writeFloatLE(NaN,nonFinite.length-36);
  assert.throws(()=>sanitizeModelPreview(nonFinite),{code:"MODEL_PREVIEW_INVALID"});
});
