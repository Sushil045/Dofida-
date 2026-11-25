export function modelFixture(change:Record<string,unknown>={}) {
  const doc={
    asset:{version:"2.0",generator:"Fixture name stripped from derivative"},
    scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],
    buffers:[{byteLength:36}],bufferViews:[{buffer:0,byteLength:36}],
    accessors:[{bufferView:0,componentType:5126,count:3,type:"VEC3"}],...change,
  };
  const json=Buffer.from(JSON.stringify(doc));
  const length=Math.ceil(json.length/4)*4;
  const bytes=Buffer.alloc(28+length+36);
  bytes.write("glTF");bytes.writeUInt32LE(2,4);bytes.writeUInt32LE(bytes.length,8);
  bytes.writeUInt32LE(length,12);bytes.writeUInt32LE(0x4e4f534a,16);
  bytes.fill(32,20,20+length);json.copy(bytes,20);
  bytes.writeUInt32LE(36,20+length);bytes.writeUInt32LE(0x004e4942,24+length);
  bytes.writeFloatLE(1,40+length);bytes.writeFloatLE(1,56+length);
  return bytes;
}
