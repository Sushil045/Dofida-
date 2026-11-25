// Bundled filaments and travelling sparks share one curved flow field.
// GPU positions keep the release independent of frame rate and CPU particle loops.
const flow=`
  attribute vec3 aOrigin,aEnd,aColour;
  attribute float aSeed,aField;
  uniform float uTime,uTravel,uFracture,uOpacity,uHeight,uPixelRatio;
  uniform vec2 uViewport;
  varying vec3 vColour;varying float vAlpha;
  vec3 course(float t){
    float arch=sin(t*3.14159265),turn=t*4.2+aSeed*.42+uTravel*.35;
    vec3 curl=vec3(sin(turn)*.92,cos(turn*.88)*.72,sin(turn*.7)*.35)*arch;
    return mix(aOrigin,aEnd,t)+curl;
  }
  float activation(){return smoothstep(aField-.1,aField+.22,uFracture);}
  float envelope(float t){
    float front=smoothstep(t-.1,t+.1,min(1.18,uTravel*1.6));
    return front*smoothstep(0.,.08,t)*(1.-smoothstep(.86,1.,t));
  }
`;
const lineVertex=`${flow}
  attribute vec3 aRibbon;
  varying float vSide,vThread,vAlong,vSeed;
  void main(){
    float t=aRibbon.x;
    vec4 p=projectionMatrix*modelViewMatrix*vec4(course(t),1.);
    vec4 next=projectionMatrix*modelViewMatrix*vec4(course(min(1.,t+.008)),1.);
    vec2 direction=normalize((next.xy/next.w-p.xy/p.w)*uViewport);
    vec2 normal=vec2(-direction.y,direction.x);
    // Height-normalized offset yields thin, stable filaments on narrow viewports too.
    p.xy+=normal*aRibbon.y*aRibbon.z*uPixelRatio/uViewport*p.w;
    gl_Position=p;vSide=aRibbon.y;vColour=aColour;vAlong=t;vSeed=aSeed;
    vThread=.45+.55*pow(.5+.5*sin(t*49.+aSeed*3.),5.);
    vAlpha=activation()*envelope(t)*uOpacity;
  }
`;
const lineFragment=`
  varying vec3 vColour;varying float vAlpha,vSide,vThread;
  void main(){
    float core=exp(-vSide*vSide*7.),feather=pow(max(0.,1.-abs(vSide)),1.4);
    gl_FragColor=vec4(vColour*1.35,(core*.7+feather*.25)*vAlpha*vThread);
    #include <colorspace_fragment>
  }
`;
const cloudFragment=`
  varying vec3 vColour;varying float vAlpha,vSide,vThread,vAlong,vSeed;
  uniform float uTime;
  float cloudHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float cloudNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(cloudHash(i),cloudHash(i+vec2(1.,0.)),f.x),mix(cloudHash(i+vec2(0.,1.)),cloudHash(i+1.),f.x),f.y);
  }
  void main(){
    vec2 p=vec2(vAlong*38.-uTime*.14,vSide*2.8+vSeed);
    float broad=cloudNoise(p),detail=cloudNoise(p*3.7+vec2(broad*2.,0.));
    float edge=pow(max(0.,1.-abs(vSide)),1.6);
    float billow=smoothstep(.2,.85,broad*.7+detail*.3)*edge;
    float vein=pow(1.-abs(detail*2.-1.),9.);
    vec3 colour=mix(vColour*.3,vColour*1.2,broad)+vec3(.14,.025,.14)*vein;
    gl_FragColor=vec4(colour,billow*vAlpha*.34);
    #include <colorspace_fragment>
  }
`;
const sparkVertex=`${flow}
  attribute vec3 aSpark;
  varying float vCore;
  void main(){
    float t=fract(aSpark.x+uTime*(.018+aSpark.z*.012));
    vec3 p=course(t);
    float spread=sin(t*3.14159265)*(.025+aSpark.z*.09);
    p.xy+=vec2(sin(aSeed*17.+t*11.),cos(aSeed*23.-t*9.))*spread;
    vec4 view=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*view;
    gl_PointSize=clamp(aSpark.y*uPixelRatio*(4.5/max(2.,-view.z)),1.,7.*uPixelRatio);
    vColour=aColour;vCore=aSpark.z;
    vAlpha=activation()*envelope(t)*uOpacity*(.38+.62*aSpark.z);
  }
`;
const sparkFragment=`
  varying vec3 vColour;varying float vAlpha,vCore;
  void main(){
    vec2 p=(gl_PointCoord-.5)*2.;float r=length(p);
    float core=exp(-r*r*16.);
    float halo=exp(-r*r*4.)*.23;
    float cross=exp(-abs(p.x*p.y)*90.)*pow(max(0.,1.-r),4.)*.15*step(.9,vCore);
    gl_FragColor=vec4(vColour*1.65,(core+halo+cross)*vAlpha);
    #include <colorspace_fragment>
  }
`;

export function createIntroStreams(THREE,{own,targets,releaseFields,random,mobile}){
  const count=mobile?48:96,segments=56,sparkCount=mobile?1600:3600;
  const group=new THREE.Group(),uniforms={uTime:{value:0},uTravel:{value:0},uFracture:{value:0},
    uOpacity:{value:0},uHeight:{value:innerHeight},uPixelRatio:{value:1},uViewport:{value:new THREE.Vector2(innerWidth,innerHeight)}};
  const colours=['#9d3ee3','#ec36ba','#d79af6','#7040ba','#f3b4ec'].map(hex=>new THREE.Color(hex));
  const paths=[];
  const origins=Array.from({length:6},()=>Math.floor(random()*releaseFields.length));
  for(let i=0;i<count;i++){
    const bundle=i%6,lane=Math.floor(i/6),angle=[.3,1.35,2.4,3.4,4.55,5.65][bundle];
    const sample=origins[bundle],o=sample*3;
    const spread=(lane/(count/6)-.5),radius=4.2+bundle%3*.65;
    paths.push({origin:[targets[o]+spread*.07,targets[o+1]+spread*.07,targets[o+2]],
      end:[Math.cos(angle)*radius+spread*.52,Math.sin(angle)*radius*.64+spread*.4,.7+(bundle%3)*.2],
      seed:bundle*1.9+spread*.75,colour:colours[bundle%colours.length],sample,width:lane%5===0?2.1:.8+random()*.7});
  }
  const fieldBindings=[];
  function attributes(total,kind){
    const data={origin:new Float32Array(total*3),end:new Float32Array(total*3),colour:new Float32Array(total*3),
      seed:new Float32Array(total),field:new Float32Array(total),detail:new Float32Array(total*3)};
    data.kind=kind;data.samples=new Uint16Array(total);return data;
  }
  function set(data,index,path,detail){
    const o=index*3;data.origin.set(path.origin,o);data.end.set(path.end,o);path.colour.toArray(data.colour,o);
    data.seed[index]=path.seed;data.samples[index]=path.sample;data.field[index]=releaseFields[path.sample];data.detail.set(detail,o);
  }
  function geometryFor(data){
    const geometry=own(new THREE.BufferGeometry());
    // A position attribute supplies the draw count; actual positions are shader-authored.
    geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(data.seed.length*3),3));
    for(const [name,array,itemSize] of [['aOrigin',data.origin,3],['aEnd',data.end,3],['aColour',data.colour,3],
      ['aSeed',data.seed,1],['aField',data.field,1],[data.kind,data.detail,3]])geometry.setAttribute(name,new THREE.BufferAttribute(array,itemSize));
    fieldBindings.push({attribute:geometry.attributes.aField,samples:data.samples});return geometry;
  }
  const lines=attributes(count*(segments+1)*2,'aRibbon'),indices=[];
  for(let i=0;i<count;i++)for(let j=0;j<=segments;j++){
    const index=(i*(segments+1)+j)*2,path=paths[i];
    set(lines,index,path,[j/segments,-1,path.width]);set(lines,index+1,path,[j/segments,1,path.width]);
    if(j<segments)indices.push(index,index+1,index+2,index+1,index+3,index+2);
  }
  const lineGeometry=geometryFor(lines);lineGeometry.setIndex(indices);
  const lineMaterial=own(new THREE.ShaderMaterial({vertexShader:lineVertex,fragmentShader:lineFragment,uniforms,
    transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:false}));
  const ribbons=new THREE.Mesh(lineGeometry,lineMaterial);ribbons.frustumCulled=false;ribbons.renderOrder=2;group.add(ribbons);
  const clouds=attributes(6*(segments+1)*2,'aRibbon'),cloudIndices=[];
  for(let i=0;i<6;i++)for(let j=0;j<=segments;j++){
    const index=(i*(segments+1)+j)*2,path=paths[i],width=mobile?42:70;
    set(clouds,index,path,[j/segments,-1,width]);set(clouds,index+1,path,[j/segments,1,width]);
    if(j<segments)cloudIndices.push(index,index+1,index+2,index+1,index+3,index+2);
  }
  const cloudGeometry=geometryFor(clouds);cloudGeometry.setIndex(cloudIndices);
  const cloudMaterial=own(new THREE.ShaderMaterial({vertexShader:lineVertex,fragmentShader:cloudFragment,uniforms,
    transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:false}));
  const cloudsMesh=new THREE.Mesh(cloudGeometry,cloudMaterial);cloudsMesh.frustumCulled=false;cloudsMesh.renderOrder=1;group.add(cloudsMesh);
  const sparks=attributes(sparkCount,'aSpark');
  for(let i=0;i<sparkCount;i++)set(sparks,i,paths[i%count],[random(),random()>.96?4.2+random()*1.8:1.2+random()*1.5,random()]);
  const sparkMaterial=own(new THREE.ShaderMaterial({vertexShader:sparkVertex,fragmentShader:sparkFragment,uniforms,
    transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,toneMapped:false}));
  const points=new THREE.Points(geometryFor(sparks),sparkMaterial);points.frustumCulled=false;points.renderOrder=3;group.add(points);
  return {group,
    syncFields(){for(const {attribute,samples} of fieldBindings){for(let i=0;i<samples.length;i++)attribute.array[i]=releaseFields[samples[i]];attribute.needsUpdate=true;}},
    update({time,phase,pixelRatio,height,width}){
      uniforms.uTime.value=time;uniforms.uTravel.value=phase.scatter;uniforms.uFracture.value=phase.fracture;
      uniforms.uOpacity.value=phase.streams;uniforms.uHeight.value=height;uniforms.uPixelRatio.value=pixelRatio;
      uniforms.uViewport.value.set(width,height);
      group.visible=phase.streams>0;
    }
  };
}
