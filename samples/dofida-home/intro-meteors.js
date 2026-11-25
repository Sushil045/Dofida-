// Original depth-layered streaks, informed by the supplied AA-VFX motion reference.
// Batched quads allow a soft foreground profile without a blur/postprocessing pass.
const meteorVertex=`
  attribute vec4 aMeteor,aStyle;
  uniform float uTime,uAspect,uDive,uNextDive,uOpacity;
  uniform vec2 uAnchor;
  varying vec2 vUv;varying float vAlpha,vDepth,vTint,vSoft;
  vec2 headAt(float cycle,float dive){
    vec2 head=vec2(aMeteor.x*2.-1.,1.65-cycle*3.3);
    head.x-=cycle*(.55+aMeteor.w*.24)/uAspect;
    vec2 centre=(uAnchor-.5)*2.;
    return centre+(head-centre)*(1.+dive*aMeteor.w*.72);
  }
  void main(){
    float depth=aMeteor.w;
    float cycle=fract(aMeteor.y+uTime*aMeteor.z);
    vec2 head=headAt(cycle,uDive);
    // Use an unwrapped next cycle: the boundary fades cover recycling, and a
    // wrap must never flip a streak across the screen. Include camera travel.
    vec2 next=headAt(cycle+.016*aMeteor.z,uNextDive);
    vec2 direction=normalize((next-head)*vec2(uAspect,1.)+vec2(.000001));
    vec2 normal=vec2(-direction.y,direction.x);
    float length=aStyle.y*(1.+uDive*(1.2+depth*1.6));
    float width=aStyle.x*(1.+uDive*depth*.6);
    float age=(uv.y-.18)/.82;
    vec2 offset=-direction*length*age+normal*(uv.x-.5)*width;
    vec2 p=head+offset/vec2(uAspect,1.);
    gl_Position=vec4(p,0.,1.);vUv=uv;vDepth=depth;vTint=aStyle.z;vSoft=aStyle.w;
    float boundary=smoothstep(0.,.08,cycle)*(1.-smoothstep(.9,1.,cycle));
    vAlpha=uOpacity*boundary*(.25+depth*.55);
  }
`;
const meteorFragment=`
  varying vec2 vUv;varying float vAlpha,vDepth,vTint,vSoft;
  void main(){
    float x=(vUv.x-.5)*2.,age=(vUv.y-.18)/.82;
    float focus=mix(30.,3.5,vSoft);
    float profile=exp(-x*x*focus);
    float tail=pow(1.-clamp(age,0.,1.),1.8)*smoothstep(-.07,0.,age);
    float head=exp(-age*age*180.)*exp(-x*x*10.);
    float halo=exp(-x*x*2.)*tail*.1;
    vec3 colour=mix(vec3(.8,.07,.35),vec3(.6,.25,.9),vTint);
    colour=mix(colour,vec3(.98,.78,.96),head*.85);
    float alpha=(profile*tail*.8+head*.8+halo)*vAlpha*(1.-vSoft*.35);
    gl_FragColor=vec4(colour,alpha);
    #include <colorspace_fragment>
  }
`;
export function createMeteorField(THREE,{own,random,mobile}){
  const count=mobile?80:200,geometry=own(new THREE.BufferGeometry());
  const positions=new Float32Array(count*12),uvs=new Float32Array(count*8),indices=[];
  const meteors=new Float32Array(count*16),styles=new Float32Array(count*16);
  for(let i=0;i<count;i++){
    const depth=random(),near=i%19===0;
    const meteor=[random()*1.24-.12,random(),.055+depth*.085,depth];
    const style=[near?.05+random()*.025:.004+depth*depth*.018,.07+depth*depth*.25,random(),near?1:0];
    positions.set([-1,1,0,1,1,0,-1,-1,0,1,-1,0],i*12);
    uvs.set([0,1,1,1,0,0,1,0],i*8);
    for(let vertex=0;vertex<4;vertex++){meteors.set(meteor,i*16+vertex*4);styles.set(style,i*16+vertex*4);}
    const offset=i*4;indices.push(offset,offset+2,offset+1,offset+2,offset+3,offset+1);
  }
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.BufferAttribute(uvs,2));geometry.setIndex(indices);
  geometry.setAttribute('aMeteor',new THREE.BufferAttribute(meteors,4));
  geometry.setAttribute('aStyle',new THREE.BufferAttribute(styles,4));
  const uniforms={uTime:{value:0},uAspect:{value:1},uDive:{value:0},uNextDive:{value:0},uOpacity:{value:0},uAnchor:{value:new THREE.Vector2(.42,.46)}};
  const material=own(new THREE.ShaderMaterial({vertexShader:meteorVertex,fragmentShader:meteorFragment,uniforms,transparent:true,
    depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,toneMapped:false,side:THREE.DoubleSide}));
  const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=1;
  return {mesh,update({time,phase,nextDive,aspect,anchor}){
    uniforms.uTime.value=time;uniforms.uAspect.value=aspect;uniforms.uDive.value=phase.dive;
    uniforms.uOpacity.value=phase.shower;uniforms.uAnchor.value.set(anchor.x,anchor.y);mesh.visible=phase.shower>0;
    uniforms.uNextDive.value=nextDive;
  }};
}
