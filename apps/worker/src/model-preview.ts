import { z } from "zod";
import { ensure } from "../../api/src/platform/errors.js";

export const modelLimit = 8 * 1024 * 1024;
const maxVertices = 100_000;
const maxIndices = 300_000;
const index = z.number().int().min(0).max(7);
const byteCount = z.number().int().min(0).max(modelLimit);
const schema = z.strictObject({
  asset: z.strictObject({ version: z.literal("2.0"), generator: z.string().max(200).optional() }),
  scene: z.literal(0).optional(),
  scenes: z.tuple([z.strictObject({ nodes: z.tuple([z.literal(0)]) })]),
  nodes: z.tuple([z.strictObject({ mesh: z.literal(0) })]),
  meshes: z.tuple([z.strictObject({ primitives: z.tuple([z.strictObject({
    attributes: z.strictObject({ POSITION: index }), indices: index.optional(), mode: z.literal(4).optional(),
  })]) })]),
  buffers: z.tuple([z.strictObject({ byteLength: byteCount })]),
  bufferViews: z.array(z.strictObject({
    buffer: z.literal(0), byteOffset: byteCount.optional(), byteLength: byteCount,
    target: z.union([z.literal(34962),z.literal(34963)]).optional(),
  })).min(1).max(2),
  accessors: z.array(z.strictObject({
    bufferView: index, byteOffset: byteCount.optional(), count: z.number().int().min(1).max(maxIndices),
    componentType: z.union([z.literal(5123),z.literal(5125),z.literal(5126)]),
    type: z.enum(["SCALAR","VEC3"]),
    min: z.array(z.number().finite()).max(3).optional(), max: z.array(z.number().finite()).max(3).optional(),
  })).min(1).max(2),
});

function valid(condition: unknown): asserts condition {
  ensure(condition,422,"MODEL_PREVIEW_INVALID","Use a self-contained, untextured triangle-mesh GLB within the preview limits");
}

function pack(document: object, binary: Buffer) {
  const json=Buffer.from(JSON.stringify(document));
  const jsonSize=Math.ceil(json.length/4)*4;
  const binSize=Math.ceil(binary.length/4)*4;
  const output=Buffer.alloc(28+jsonSize+binSize);
  output.write("glTF"); output.writeUInt32LE(2,4); output.writeUInt32LE(output.length,8);
  output.writeUInt32LE(jsonSize,12); output.writeUInt32LE(0x4e4f534a,16);
  output.fill(0x20,20,20+jsonSize);
  json.copy(output,20);
  output.writeUInt32LE(binSize,20+jsonSize); output.writeUInt32LE(0x004e4942,24+jsonSize);
  binary.copy(output,28+jsonSize);
  return output;
}

export function sanitizeModelPreview(input: Buffer) {
  valid(input.length>=28 && input.length<=modelLimit && input.toString("ascii",0,4)==="glTF");
  valid(input.readUInt32LE(4)===2 && input.readUInt32LE(8)===input.length);
  const jsonSize=input.readUInt32LE(12);
  valid(jsonSize>0 && jsonSize<=65536 && jsonSize%4===0 && 28+jsonSize<=input.length && input.readUInt32LE(16)===0x4e4f534a);
  const binarySize=input.readUInt32LE(20+jsonSize);
  valid(binarySize%4===0 && 28+jsonSize+binarySize===input.length && input.readUInt32LE(24+jsonSize)===0x004e4942);
  let json: unknown;
  try { json=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(input.subarray(20,20+jsonSize))); }
  catch { valid(false); }
  const parsed=schema.safeParse(json);
  valid(parsed.success);
  const doc=parsed.data;
  const binary=input.subarray(28+jsonSize);
  const declared=doc.buffers[0].byteLength;
  valid(declared<=binary.length && binary.length-declared<=3);
  function read(accessorIndex:number,componentSize:number,components:number) {
    const accessor=doc.accessors[accessorIndex];
    valid(accessor);
    const view=doc.bufferViews[accessor.bufferView];
    valid(view);
    const start=view.byteOffset??0;
    const offset=accessor.byteOffset??0;
    const length=accessor.count*components*componentSize;
    valid(start+view.byteLength<=declared && offset+length<=view.byteLength && (start+offset)%componentSize===0);
    return binary.subarray(start+offset,start+offset+length);
  }
  const primitive=doc.meshes[0].primitives[0];
  const positions=doc.accessors[primitive.attributes.POSITION];
  valid(positions?.type==="VEC3" && positions.componentType===5126 && positions.count<=maxVertices);
  const vertices=read(primitive.attributes.POSITION,4,3);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<vertices.length;i+=4){
    const n=vertices.readFloatLE(i),axis=(i/4)%3;
    valid(Number.isFinite(n) && Math.abs(n)<=1_000_000);
    min[axis]=Math.min(min[axis]!,n);max[axis]=Math.max(max[axis]!,n);
  }
  const views=[{buffer:0,byteOffset:0,byteLength:vertices.length,target:34962}];
  const accessors: object[]=[{bufferView:0,componentType:5126,count:positions.count,type:"VEC3",min,max}];
  let indices:Buffer|undefined;
  if(primitive.indices!==undefined){
    const source=doc.accessors[primitive.indices];
    valid(source?.type==="SCALAR" && (source.componentType===5123||source.componentType===5125) && source.count%3===0);
    const width=source.componentType===5123?2:4;
    indices=read(primitive.indices,width,1);
    for(let i=0;i<indices.length;i+=width)valid(indices.readUIntLE(i,width)<positions.count);
    views.push({buffer:0,byteOffset:vertices.length,byteLength:indices.length,target:34963});
    accessors.push({bufferView:1,componentType:source.componentType,count:source.count,type:"SCALAR"});
  } else valid(positions.count%3===0);
  const geometry=indices?Buffer.concat([vertices,indices]):vertices;
  return {bytes:pack({
    asset:{version:"2.0"},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0},...(indices && {indices:1}),mode:4}]}],
    buffers:[{byteLength:geometry.length}],bufferViews:views,accessors,
  },geometry), vertices:positions.count};
}
